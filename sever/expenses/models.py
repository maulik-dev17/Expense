from django.db import models

EXPENSE_CATEGORIES = ("Food", "Travel", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other")
INCOME_CATEGORIES = ("Salary", "Other income")
PAYMENT_METHODS = ("UPI", "Cash", "Card", "Bank transfer")


class Account(models.Model):
    name = models.CharField(max_length=50, unique=True)
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return self.name


class Goal(models.Model):
    name = models.CharField(max_length=50)
    target = models.DecimalField(max_digits=12, decimal_places=2)
    saved = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return self.name


class Expense(models.Model):
    """One transaction (money out when kind='expense', money in when kind='income')."""

    CATEGORIES = [(c, c) for c in EXPENSE_CATEGORIES + INCOME_CATEGORIES]
    METHODS = [(m, m) for m in PAYMENT_METHODS]

    kind = models.CharField(max_length=7, choices=[("expense", "Expense"), ("income", "Income")], default="expense")
    account = models.ForeignKey(Account, null=True, blank=True, on_delete=models.PROTECT)
    title = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=30, choices=CATEGORIES)
    date = models.DateField(db_index=True)
    payment_method = models.CharField(max_length=20, choices=METHODS)
    description = models.TextField(blank=True, max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]

    def __str__(self):
        sign = "+" if self.kind == "income" else "-"
        return f"{self.title} ({sign}{self.amount})"


class Budget(models.Model):
    category = models.CharField(max_length=30, choices=Expense.CATEGORIES, unique=True)
    limit = models.DecimalField(max_digits=12, decimal_places=2)

    def __str__(self):
        return f"{self.category}: {self.limit}"
