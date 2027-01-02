# Kubelore

An AI assistant for Kubernetes. Ask it to explain something, paste an error or a broken file, get YAML that's been checked, or practise with a quiz.

Every answer is based on real sources and links to them:

| Source | Passages | Used for |
|---|---|---|
| [Kubernetes documentation](https://kubernetes.io/docs/) for 1.38 | 7,788 | The facts |
| [Stack Overflow questions](https://huggingface.co/datasets/mcipriano/stackoverflow-kubernetes-questions), up to 2023, without outdated ones | 27,769 | Real problems and fixes |
| [Failing Pods](https://huggingface.co/datasets/Sandeshparjanya/k8s-pod-failure-rca) with events and logs | 1,422 | Recognising a failure |

## What's in it

- **Chat** that explains, finds problems and writes checked YAML. Chats are saved, and you can search and delete them.
- **CKA practice**: 23 original hands-on tasks, weighted like the exam. You write the YAML, and fixed rules mark it, not AI. Each
  task has a tested solution, and Kubelore suggests what to practise next.
- **Login** with GitHub, so everyone has their own chats, progress and daily limit. It's optional on your own computer.

## How it works

```
Browser → web (Next.js) → api (FastAPI) → Postgres with pgvector
                              ├→ Groq, or Gemini when Groq is busy
                              └→ kubeconform
data (runs once) → fills Postgres
```

1. A small model works out what you need: an explanation, a fix, a file or a quiz.
2. The API searches by meaning and by exact words, and combines the results.
3. A larger model answers from what was found, and numbers its sources.
4. YAML is checked against the official Kubernetes schemas. If there's a mistake, the model gets one chance to correct it. You always see the result of the check.

The check covers the structure of a file. It can't tell if an image exists, or if a file suits your cluster.

## How good is it?

Tested on recordings of failing Pods that aren't in its data. A second AI compared each answer with the known cause.

| Exam | Right cause found |
|---|---|
| Common failures | 27 of 29 |
| Misleading failures, such as a healthy database next to a broken setting | 11 of 15 |

The harder exam was answered entirely by the small backup model, because the main one had reached its free limit. An
earlier version, before the latest changes, scored 12. The exam of common failures hasn't been repeated since then, and its
grading was sometimes generous. Most misses were right in general but lacked a detail; one named a wrong port. The test is
in [`api/evals/failures.py`](api/evals/failures.py).

It's a study and troubleshooting helper, not an authority. Explanations and quizzes are only spot-checked by hand, and the
small backup model sometimes leaves out steps. Check a command before you use it on a cluster that matters. For the
exam, practise on a real cluster too.

Groq's free plan allows about 100 questions a day. After that the backup model answers.

## Run it

You need Docker, [uv](https://docs.astral.sh/uv/), and free keys from [Groq](https://console.groq.com/keys) and [Google AI Studio](https://aistudio.google.com/apikey).

```bash
cp env.example .env        # add your keys and a database password
./data/prepare.sh          # once; takes about an hour on a laptop
docker compose up -d --build
```

Open http://localhost:3100. Requests from other websites are refused.

### Login

Without these settings there's no login, and everything belongs to one person. To turn it on:

1. Create an [OAuth app](https://github.com/settings/applications/new) on GitHub, with `http://localhost:3100` as its homepage
   and `http://localhost:3100/auth/callback` as its callback address.
2. Put its `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `.env`, and a `SESSION_SECRET` from `openssl rand -hex 32`.
3. Run `docker compose up -d`.

For a public address, set `SITE_HOST` too, and use https. Kubelore refuses to work on a public address without a login.

Anyone with a GitHub account can sign in. Kubelore asks GitHub for the public profile only, and doesn't keep the access it
gets. It remembers who you are for 7 days in a signed cookie. To sign everyone out at once, change `SESSION_SECRET`.

Click your name in the menu if you want to delete your account with everything saved in it.

## Privacy

Messages are sent to Groq or Google to be answered, and kept in your own database. Likely passwords, tokens, keys and the
values in `Secret` files are replaced with `HIDDEN` first. This uses fixed rules, so it can miss some: check before you paste.

## Tests

```bash
cd api && uv run --group test pytest
cd data && uv run --group test --group build pytest
cd web && npm ci && npm run typecheck && npm test
```

With the app running, this checks every practice task with the real validator:

```bash
docker compose exec -T api python - < api/evals/practice.py
```

## Pipeline

[Every change](.github/workflows/pipeline.yml) goes through GitHub Actions:

1. **Test** the website, API and data code, and check their packages for known flaws.
2. **Check** the Dockerfiles for unsafe settings, and every commit for leaked keys.
3. **Build** the four images and scan them for known flaws. This also runs every Monday, because new flaws are found in old packages.
4. **Start** the whole app with a small sample of data, and use it from the outside. This needs no keys.

## Credits

- Kubernetes documentation: The Kubernetes Authors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- Stack Overflow content: its authors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), collected by mcipriano
- Failing Pods: Sandesh Parjanya, Apache 2.0
- Schemas: [kubernetes-json-schema](https://github.com/yannh/kubernetes-json-schema)
