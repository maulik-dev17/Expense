from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from django.db.models import Sum

from .models import Account, Budget, Expense, Goal


class AccountSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()

    class Meta:
        model = Account
        fields = ["id", "name", "opening_balance", "balance"]

    def get_balance(self, account):
        def total(kind):
            return account.expense_set.filter(kind=kind).aggregate(t=Sum("amount"))["t"] or 0
        return account.opening_balance + total("income") - total("expense")


class GoalSerializer(serializers.ModelSerializer):
    target = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1"))
    saved = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"), required=False)

    class Meta:
        model = Goal
        fields = "__all__"


class BudgetSerializer(serializers.ModelSerializer):
    limit = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("1"))

    class Meta:
        model = Budget
        fields = "__all__"


class ExpenseSerializer(serializers.ModelSerializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))

    class Meta:
        model = Expense
        fields = ["id", "kind", "account", "title", "amount", "category", "date", "payment_method", "description"]

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Date cannot be in the future.")
        return value
