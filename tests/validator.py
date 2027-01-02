"""Checks that the real validator works inside the API's container, where its program and the Kubernetes schemas are.

Usage, with the app running: docker compose exec -T api python - < tests/validator.py
"""

from kubelore.validate import check

GOOD = """
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  containers:
    - name: web
      image: nginx:1.29
"""

right, typo, old = check(GOOD), check(GOOD.replace("image:", "imge:")), check(GOOD.replace("v1", "extensions/v1beta1"))
assert right == {"status": "valid", "problems": []}, right
assert typo["status"] == "invalid", typo
assert typo["problems"], typo
assert old["status"] != "valid", old
print("The validator works")
