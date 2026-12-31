from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase


class ExpenseTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user("admin", password="secret-password-1", is_staff=True)
        self.viewer = User.objects.create_user("viewer", password="secret-password-2", is_staff=False)
        self.today = str(timezone.localdate())

    def test_owner_crud(self):
        self.client.force_authenticate(self.admin)
        data = {
            "title": "Tea",
            "amount": "20",
            "category": "Food",
            "payment_method": "Cash",
            "date": self.today,
        }
        made = self.client.post("/api/expenses/", data)
        self.assertEqual(made.status_code, 201)
        url = f"/api/expenses/{made.data['id']}/"
        self.assertEqual(self.client.patch(url, {"amount": "25"}).data["amount"], "25.00")
        self.assertEqual(len(self.client.get("/api/expenses/").data), 1)
        self.assertEqual(self.client.delete(url).status_code, 204)

    def test_balance_and_protected_account_delete(self):
        self.client.force_authenticate(self.admin)
        acc = self.client.post("/api/accounts/", {"name": "Bank", "opening_balance": "100"})
        self.assertEqual(acc.status_code, 201)
        self.assertEqual(float(acc.data["balance"]), 100)
        acc_id = acc.data["id"]

        for kind, amount, category in (("income", "50", "Salary"), ("expense", "30", "Other")):
            res = self.client.post(
                "/api/expenses/",
                {
                    "kind": kind,
                    "account": acc_id,
                    "title": "t",
                    "amount": amount,
                    "category": category,
                    "payment_method": "UPI",
                    "date": self.today,
                },
            )
            self.assertEqual(res.status_code, 201)

        self.assertEqual(float(self.client.get("/api/accounts/").data[0]["balance"]), 120)
        # Account with transactions cannot be deleted silently.
        self.assertEqual(self.client.delete(f"/api/accounts/{acc_id}/").status_code, 400)

    def test_unauthenticated_blocked_everywhere(self):
        self.assertEqual(self.client.get("/api/expenses/").status_code, 401)
        self.assertEqual(self.client.get("/api/accounts/").status_code, 401)
        self.assertEqual(self.client.get("/api/goals/").status_code, 401)
        self.assertEqual(self.client.get("/api/budgets/").status_code, 401)
        self.assertEqual(self.client.get("/api/me/").status_code, 401)
        self.assertEqual(self.client.get("/api/meta/").status_code, 401)
        self.assertEqual(self.client.post("/api/logout/").status_code, 401)

    def test_viewer_can_read_only(self):
        self.client.force_authenticate(self.admin)
        created = self.client.post(
            "/api/expenses/",
            {
                "title": "Lunch",
                "amount": "150",
                "category": "Food",
                "payment_method": "UPI",
                "date": self.today,
                "description": "Office canteen",
            },
        ).data

        # Viewer logs in and receives is_admin=False
        self.client.force_authenticate(None)
        login_res = self.client.post("/api/login/", {"username": "viewer", "password": "secret-password-2"})
        self.assertEqual(login_res.status_code, 200)
        self.assertFalse(login_res.data["is_admin"])
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {login_res.data['token']}")

        # Viewer can read, search, and filter
        self.assertEqual(self.client.get("/api/me/").data["is_admin"], False)
        self.assertEqual(len(self.client.get("/api/expenses/?search=canteen").data), 1)
        self.assertEqual(len(self.client.get("/api/expenses/?category=Travel").data), 0)
        self.assertEqual(self.client.get("/api/accounts/").status_code, 200)
        self.assertEqual(self.client.get("/api/goals/").status_code, 200)
        self.assertEqual(self.client.get("/api/budgets/").status_code, 200)

        # Viewer CANNOT add, edit, or delete anything
        self.assertEqual(
            self.client.post(
                "/api/expenses/",
                {"title": "Hack", "amount": "99", "category": "Food", "payment_method": "Cash", "date": self.today},
            ).status_code,
            403,
        )
        self.assertEqual(self.client.patch(f"/api/expenses/{created['id']}/", {"amount": "1"}).status_code, 403)
        self.assertEqual(self.client.delete(f"/api/expenses/{created['id']}/").status_code, 403)
        self.assertEqual(self.client.post("/api/accounts/", {"name": "Fake", "opening_balance": "0"}).status_code, 403)
        self.assertEqual(self.client.post("/api/goals/", {"name": "Fake", "target": "10"}).status_code, 403)
        self.assertEqual(self.client.post("/api/budgets/", {"category": "Food", "limit": "10"}).status_code, 403)

    def test_validation_rules(self):
        self.client.force_authenticate(self.admin)
        tomorrow = str(timezone.localdate() + timedelta(days=1))

        # Future date rejected
        self.assertEqual(
            self.client.post(
                "/api/expenses/",
                {"title": "Future", "amount": "10", "category": "Food", "payment_method": "Cash", "date": tomorrow},
            ).status_code,
            400,
        )
        # Negative amount rejected
        self.assertEqual(
            self.client.post(
                "/api/expenses/",
                {"title": "Neg", "amount": "-5", "category": "Food", "payment_method": "Cash", "date": self.today},
            ).status_code,
            400,
        )
        # Mismatched kind and category rejected
        self.assertEqual(
            self.client.post(
                "/api/expenses/",
                {"kind": "expense", "title": "Bad", "amount": "10", "category": "Salary", "payment_method": "Cash", "date": self.today},
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/expenses/",
                {"kind": "income", "title": "Bad", "amount": "10", "category": "Food", "payment_method": "Cash", "date": self.today},
            ).status_code,
            400,
        )
        # Patching only category to mismatched kind rejected
        ok = self.client.post(
            "/api/expenses/",
            {"kind": "expense", "title": "Coffee", "amount": "50", "category": "Food", "payment_method": "Cash", "date": self.today},
        ).data
        self.assertEqual(self.client.patch(f"/api/expenses/{ok['id']}/", {"category": "Salary"}).status_code, 400)

        # Income category budget rejected
        self.assertEqual(self.client.post("/api/budgets/", {"category": "Salary", "limit": "5000"}).status_code, 400)

    def test_expired_token_rejected(self):
        token = Token.objects.create(user=self.admin)
        Token.objects.filter(pk=token.pk).update(created=timezone.now() - timedelta(days=30))
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        self.assertEqual(self.client.get("/api/expenses/").status_code, 401)
        self.assertFalse(Token.objects.filter(pk=token.pk).exists())
