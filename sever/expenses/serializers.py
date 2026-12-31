from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers

from .models import Account, Budget, EXPENSE_CATEGORIES, Expense, Goal, INCOME_CATEGORIES


class AccountSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()

    class Meta:
        model = Account
        fields = ["id", "name", "opening_balance", "balance"]

    def get_balance(self, account):
        # Use queryset annotations from AccountViewSet to avoid N+1 queries.
        income = getattr(account, "income_total", None)
        expense = getattr(account, "expense_total", None)
        if income is None or expense is None:
            income = account.expense_set.filter(kind="income").aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
            expense = account.expense_set.filter(kind="expense").aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        return account.opening_balance + income - expense


class GoalSerializer(serializers.ModelSerializer):
    target = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1"))
    saved = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"), required=False)

    class Meta:
        model = Goal
        fields = ["id", "name", "target", "saved"]


class BudgetSerializer(serializers.ModelSerializer):
    limit = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1"))

    class Meta:
        model = Budget
        fields = ["id", "category", "limit"]

    def validate_category(self, value):
        if value not in EXPENSE_CATEGORIES:
            raise serializers.ValidationError("Budgets can only be set for expense categories.")
        return value


class ExpenseSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))

    class Meta:
        model = Expense
        fields = ["id", "kind", "account", "title", "amount", "category", "date", "payment_method", "description"]

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Date cannot be in the future.")
        return value

    def validate(self, attrs):
        kind = attrs.get("kind", getattr(self.instance, "kind", "expense"))
        category = attrs.get("category", getattr(self.instance, "category", None))
        allowed = INCOME_CATEGORIES if kind == "income" else EXPENSE_CATEGORIES
        if category and category not in allowed:
            raise serializers.ValidationError(
                {"category": f"'{category}' is not a valid category for {kind}."}
            )
        return attrs
