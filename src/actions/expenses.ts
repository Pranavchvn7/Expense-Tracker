"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { notFound, safely, type ActionResult, limitReached } from "@/lib/errors";
import { getUserCurrency } from "@/lib/preferences";
import { assertOwnCategory } from "@/lib/ownership";
import { checkBudgetAlert } from "@/lib/notify";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { expenseCreate, expenseQuickInput, expenseUpdate, formToObject, idInput, reconcileInput, uuid } from "@/lib/validation";

const MAX_EXPENSES_PER_USER = 50_000;

export async function createExpense(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:create:${userId}`, 60, 60);
    const input = expenseCreate.parse(formToObject(fd));
    await assertOwnCategory(userId, input.categoryId);

    const total = await prisma.expense.count({ where: { userId } });
    if (total >= MAX_EXPENSES_PER_USER) throw limitReached("expenses", MAX_EXPENSES_PER_USER);

    try {
    await prisma.expense.create({
      data: {
        userId,
        clientRef: input.clientRef ?? null,
        categoryId: input.categoryId ?? null,
        amountMinor: input.amount,
        currency: await getUserCurrency(),
        description: input.description,
        note: input.note ?? null,
        spentOn: input.spentOn,
        paymentMethod: input.paymentMethod ?? null,
      },
      select: { id: true },
    });
    } catch (err) {
      // Same offline entry sent again (retry after a dropped connection): already stored.
      if ((err as { code?: string }).code === "P2002" && input.clientRef) return undefined;
      throw err;
    }
    // After the response: a failed alert must never fail or slow the save.
    after(() => checkBudgetAlert(userId, input.categoryId, input.spentOn).catch(() => console.error("[budget-alert-error]")));
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/jobs", "layout");
    revalidatePath("/clients", "layout");
    return undefined;
  });
}

export async function updateExpense(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:update:${userId}`, 60, 60);
    const input = expenseUpdate.parse(formToObject(fd));
    await assertOwnCategory(userId, input.categoryId);

    // userId in WHERE: an attacker cannot touch another tenant's row by guessing an id.
    const res = await prisma.expense.updateMany({
      where: { id: input.id, userId },
      data: {
        categoryId: input.categoryId ?? null,
        amountMinor: input.amount,
        // currency is intentionally not editable: it was fixed when the entry was created
        description: input.description,
        note: input.note ?? null,
        spentOn: input.spentOn,
        paymentMethod: input.paymentMethod ?? null,
      },
    });
    if (res.count !== 1) throw notFound();
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/jobs", "layout");
    revalidatePath("/clients", "layout");
    return undefined;
  });
}

/** Mark an expense as matched (or not) against a bank or card statement. */
export async function setReconciled(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:reconcile:${userId}`, 120, 60);
    const input = reconcileInput.parse(formToObject(fd));
    const res = await prisma.expense.updateMany({
      where: { id: input.id, userId },
      data: { reconciled: input.reconciled === "1" },
    });
    if (res.count !== 1) throw notFound();
    revalidatePath("/expenses");
    return undefined;
  });
}

export async function deleteExpense(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:delete:${userId}`, 60, 60);
    const { id } = idInput.parse(formToObject(fd));
    const res = await prisma.expense.deleteMany({ where: { id, userId } });
    if (res.count !== 1) throw notFound();
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/jobs", "layout");
    revalidatePath("/clients", "layout");
    return undefined;
  });
}

// Bulk actions take the selected ids from the same form. Each id list is capped and every
// query carries userId, so ids that belong to someone else simply match nothing.
const bulkIds = z.array(uuid).min(1).max(200);

/** Mark many expenses as matched (or not) with one request. */
export async function bulkSetReconciled(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:bulk-reconcile:${userId}`, 30, 60);
    const ids = bulkIds.parse(fd.getAll("id"));
    const reconciled = reconcileInput.shape.reconciled.parse(fd.get("reconciled"));
    await prisma.expense.updateMany({
      where: { userId, id: { in: ids } },
      data: { reconciled: reconciled === "1" },
    });
    revalidatePath("/expenses");
    return undefined;
  });
}

/** Delete many expenses with one request. */
export async function bulkDeleteExpenses(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:bulk-delete:${userId}`, 20, 60);
    const ids = bulkIds.parse(fd.getAll("id"));
    const res = await prisma.expense.deleteMany({ where: { userId, id: { in: ids } } });
    if (res.count === 0) throw notFound();
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    revalidatePath("/jobs", "layout");
    revalidatePath("/clients", "layout");
    return undefined;
  });
}

/** Inline edit from the grid: change the description and/or the paid-with method of one expense. */
export async function quickUpdateExpense(fd: FormData): Promise<ActionResult> {
  return safely(async () => {
    const { userId } = await requireSession();
    await rateLimit(`expense:quick:${userId}`, 120, 60);
    const raw = formToObject(fd);
    // An empty method means "Not set". The shared validator treats empty as "not sent", so handle it here.
    const clearMethod = raw.paymentMethod === "";
    const input = expenseQuickInput.parse({ ...raw, paymentMethod: clearMethod ? undefined : raw.paymentMethod });
    const data: Prisma.ExpenseUpdateManyMutationInput = {};
    if (input.description !== undefined) data.description = input.description;
    if (clearMethod) data.paymentMethod = null;
    else if (input.paymentMethod !== undefined) data.paymentMethod = input.paymentMethod;
    if (Object.keys(data).length === 0) return undefined;
    // userId in WHERE: another tenant's row can never match.
    const res = await prisma.expense.updateMany({ where: { id: input.id, userId }, data });
    if (res.count !== 1) throw notFound();
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    return undefined;
  });
}
