from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase


class ExpenseTests(APITestCase):
    def test_owner_crud(self):
        self.client.force_authenticate(User.objects.create_user("o", password="x", is_staff=True))
        data = {"title": "Tea", "amount": "20", "category": "Food", "payment_method": "Cash",
                "date": str(timezone.localdate())}
        made = self.client.post("/api/expenses/", data)
        self.assertEqual(made.status_code, 201)
        url = f"/api/expenses/{made.data['id']}/"
        self.assertEqual(self.client.patch(url, {"amount": "25"}).data["amount"], "25.00")
        self.assertEqual(len(self.client.get("/api/expenses/").data), 1)
        self.assertEqual(self.client.delete(url).status_code, 204)

    def test_balance(self):
        self.client.force_authenticate(User.objects.create_user("o", password="x", is_staff=True))
        a = self.client.post("/api/accounts/", {"name": "Bank", "opening_balance": "100"}).data["id"]
        for kind, amount in (("income", "50"), ("expense", "30")):
            self.client.post("/api/expenses/", {"kind": kind, "account": a, "title": "t", "amount": amount,
                             "category": "Other", "payment_method": "UPI", "date": str(timezone.localdate())})
        self.assertEqual(float(self.client.get("/api/accounts/").data[0]["balance"]), 120)

    def test_others_blocked(self):
        self.assertEqual(self.client.get("/api/expenses/").status_code, 401)
        self.client.force_authenticate(User.objects.create_user("v", password="x"))
        self.assertEqual(self.client.get("/api/expenses/").status_code, 403)
