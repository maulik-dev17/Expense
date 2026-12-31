from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AccountViewSet, BudgetViewSet, ExpenseViewSet, GoalViewSet, LoginView, LogoutView

router = DefaultRouter()
router.register("expenses", ExpenseViewSet)
router.register("accounts", AccountViewSet)
router.register("goals", GoalViewSet)
router.register("budgets", BudgetViewSet)

urlpatterns = [path("login/", LoginView.as_view()), path("logout/", LogoutView.as_view())] + router.urls
