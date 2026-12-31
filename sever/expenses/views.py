from rest_framework import viewsets
from rest_framework.authtoken.models import Token
from rest_framework.authtoken.views import ObtainAuthToken
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .models import Account, Budget, Expense, Goal
from .serializers import AccountSerializer, BudgetSerializer, ExpenseSerializer, GoalSerializer


class LoginView(ObtainAuthToken):
    throttle_classes = [AnonRateThrottle]

    def post(self, request, *args, **kwargs):
        serializer = self.serializer_class(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if not user.is_staff:
            return Response({"error": "This app is private."}, status=403)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key})


class LogoutView(APIView):
    def post(self, request):
        request.auth.delete()
        return Response(status=204)


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.all()
    serializer_class = ExpenseSerializer
    permission_classes = [IsAdminUser]  # only the owner


class AccountViewSet(viewsets.ModelViewSet):
    queryset = Account.objects.all().order_by("id")
    serializer_class = AccountSerializer
    permission_classes = [IsAdminUser]


class GoalViewSet(viewsets.ModelViewSet):
    queryset = Goal.objects.all().order_by("id")
    serializer_class = GoalSerializer
    permission_classes = [IsAdminUser]


class BudgetViewSet(viewsets.ModelViewSet):
    queryset = Budget.objects.all().order_by("id")
    serializer_class = BudgetSerializer
    permission_classes = [IsAdminUser]
