from decimal import Decimal

from django.db.models import DecimalField, ProtectedError, Q, Sum, Value
from django.db.models.functions import Coalesce
from rest_framework import viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .authentication import is_token_expired
from .models import Account, Budget, EXPENSE_CATEGORIES, Expense, Goal, INCOME_CATEGORIES, PAYMENT_METHODS
from .permissions import IsAdminOrReadOnly
from .serializers import AccountSerializer, BudgetSerializer, ExpenseSerializer, GoalSerializer


class LoginView(ObtainAuthToken):
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle]

    def post(self, request, *args, **kwargs):
        serializer = self.serializer_class(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, created = Token.objects.get_or_create(user=user)
        if not created and is_token_expired(token):
            token.delete()
            token = Token.objects.create(user=user)
        return Response({
            "token": token.key,
            "username": user.username,
            "is_admin": user.is_staff,
        })


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.auth:
            request.auth.delete()
        return Response(status=204)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            "username": request.user.username,
            "is_admin": request.user.is_staff,
        })


class MetaView(APIView):
    """Single source of truth for categories and payment methods."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            "expense_categories": list(EXPENSE_CATEGORIES),
            "income_categories": list(INCOME_CATEGORIES),
            "payment_methods": list(PAYMENT_METHODS),
        })


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.select_related("account").all()
    serializer_class = ExpenseSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        if kind := params.get("kind"):
            qs = qs.filter(kind=kind)
        if category := params.get("category"):
            qs = qs.filter(category=category)
        if method := params.get("payment_method"):
            qs = qs.filter(payment_method=method)
        if date_from := params.get("from"):
            qs = qs.filter(date__gte=date_from)
        if date_to := params.get("to"):
            qs = qs.filter(date__lte=date_to)
        if search := params.get("search"):
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(category__icontains=search)
                | Q(description__icontains=search)
                | Q(payment_method__icontains=search)
            )
        return qs


class AccountViewSet(viewsets.ModelViewSet):
    serializer_class = AccountSerializer
    permission_classes = [IsAdminOrReadOnly]
    queryset = Account.objects.annotate(
        income_total=Coalesce(
            Sum("expense__amount", filter=Q(expense__kind="income")),
            Value(Decimal("0.00")),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        ),
        expense_total=Coalesce(
            Sum("expense__amount", filter=Q(expense__kind="expense")),
            Value(Decimal("0.00")),
            output_field=DecimalField(max_digits=14, decimal_places=2),
        ),
    ).order_by("id")

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"error": "Cannot delete an account that still has transactions. Move or delete them first."},
                status=400,
            )


class GoalViewSet(viewsets.ModelViewSet):
    queryset = Goal.objects.all().order_by("id")
    serializer_class = GoalSerializer
    permission_classes = [IsAdminOrReadOnly]


class BudgetViewSet(viewsets.ModelViewSet):
    queryset = Budget.objects.all().order_by("id")
    serializer_class = BudgetSerializer
    permission_classes = [IsAdminOrReadOnly]
