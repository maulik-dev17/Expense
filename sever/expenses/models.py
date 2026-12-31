from django.db import models


class Account(models.Model):
    name = models.CharField(max_length=50, unique=True)
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)


class Goal(models.Model):
    name = models.CharField(max_length=50)
    target = models.DecimalField(max_digits=12, decimal_places=2)
    saved = models.DecimalField(max_digits=12, decimal_places=2, default=0)


class Expense(models.Model):  # one transaction: money in or out
    CATEGORIES = [(c, c) for c in ("Food", "Travel", "Shopping", "Bills", "Health", "Education", "Entertainment", "Other", "Salary", "Other income")]
    METHODS = [(m, m) for m in ("UPI", "Cash", "Card", "Bank transfer")]

    kind = models.CharField(max_length=7, choices=[("expense", "Expense"), ("income", "Income")], default="expense")
    account = models.ForeignKey(Account, null=True, blank=True, on_delete=models.SET_NULL)
    title = models.CharField(max_length=100)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=30, choices=CATEGORIES)
    date = models.DateField(db_index=True)
    payment_method = models.CharField(max_length=20, choices=METHODS)
    description = models.TextField(blank=True, max_length=500)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-id"]


class Budget(models.Model):
    category = models.CharField(max_length=30, choices=Expense.CATEGORIES, unique=True)
    limit = models.DecimalField(max_digits=12, decimal_places=2)
