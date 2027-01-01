import time

import pytest
import yaml

from kubelore.secrets import hide_secrets

# Made up for these tests. Split, so that secret scanners don't report them.
JWT = "eyJ" + "hbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl"


@pytest.mark.parametrize("text", [
    "DB_PASSWORD=S3CRET", "export API_KEY='S3CRET'", "password: S3CRET", "  - token: \"S3CRET\"",
    "psql --password S3CRET", "helm install x --set auth.password=S3CRET,replicas=2",
    "postgres://admin:S3CRET@db:5432/shop", "redis://:S3CRET@cache:6379", '{"clientSecret": "S3CRET", "a": 1}',
    "Authorization: Bearer S3CRET", "curl -H 'Authorization: Basic S3CRET'",
    "env:\n  - name: DB_PASSWORD\n    value: S3CRET", '{"name": "API_TOKEN", "value": "S3CRET"}',
    "-----BEGIN RSA PRIVATE KEY-----\nS3CRET\n-----END RSA PRIVATE KEY-----", "-----BEGIN PRIVATE KEY-----\nS3CRET",
    "apiVersion: v1\nkind: Secret\ndata:\n  anything: S3CRET",
    "kind: Secret\nstringData:\n  config.ini: |\n    user=a\n    S3CRET\ntype: Opaque",
    '{"data": {"user": "S3CRET"}, "kind": "Secret"}', 'PASSWORD="a \\" S3CRET"',
])
def test_secrets_are_hidden(text):
    hidden, count = hide_secrets(text)
    assert "S3CRET" not in hidden
    assert "HIDDEN" in hidden
    assert count == 1
    assert hide_secrets(hidden) == (hidden, 0)


@pytest.mark.parametrize("token", [
    JWT, "AKIA" + "A1" * 8, "gsk_" + "a1" * 20, "AIza" + "b2" * 18, "ghp_" + "c3" * 18, "glpat-" + "d4" * 10,
    "sk-" + "proj-" + "e5" * 12, "xoxb-" + "123456-abcdef",
])
def test_known_tokens_are_hidden_anywhere(token):
    assert hide_secrets(f"The log says {token} was refused") == ("The log says HIDDEN was refused", 1)


@pytest.mark.parametrize("text", [
    'secret "db-password" not found', 'volume "tls-secret" : secret "tls-cert" not found',
    "secretName: web-tls", "imagePullSecrets:\n  - name: registry-token",
    "valueFrom:\n  secretKeyRef:\n    name: db\n    key: password", "automountServiceAccountToken: false",
    "DB_PASSWORD:  <set to the key 'password' in secret 'db'>  Optional: false", "password: CHANGE_ME",
    "PASSWORD=$DB_PASSWORD", "value: $(API_TOKEN)", "password: ${PASSWORD}", "How do I create a Secret?",
    "error: invalid token: unexpected end", "http://web.shop.svc.cluster.local:8080/health",
    "image: registry.example.com:5000/web@sha256:abc", "resources: [secrets]", "tokenExpirationSeconds: 3600",
    "kind: ConfigMap\ndata:\n  mode: dark", "topologyKey: kubernetes.io/hostname", "volumes:\n- name: a\n  secret:\n    secretName: b",
])
def test_other_text_is_unchanged(text):
    assert hide_secrets(text) == (text, 0)


def test_a_hidden_file_keeps_its_shape():
    text = ("apiVersion: v1\nkind: Secret\nmetadata:\n  name: db\ndata:\n  user: YWRtaW4=\n  key: |\n    bGluZTE=\n    bGluZTI=\n"
            "type: Opaque\n---\nkind: ConfigMap\ndata:\n  mode: dark\n")
    hidden, count = hide_secrets(text)
    first, second = yaml.safe_load_all(hidden)
    assert count == 2
    assert first["data"] == {"user": "HIDDEN", "key": "HIDDEN"}
    assert (first["metadata"], first["type"]) == ({"name": "db"}, "Opaque")
    assert second["data"] == {"mode": "dark"}


@pytest.mark.parametrize("text", ["-" * 8000, "a-" * 4000, "password" * 1000, '"' * 8000, "a.pass" * 1300])
def test_strange_text_is_not_slow(text):
    start = time.perf_counter()
    hide_secrets(text)
    assert time.perf_counter() - start < 1
