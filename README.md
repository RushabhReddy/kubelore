# Kubelore

An AI assistant for Kubernetes. Ask it to explain something, paste an error or a broken file, get YAML that's been checked, or test yourself with a quiz.

It looks things up in these sources, and links to the ones it used:

| Source | Passages | Used for |
|---|---|---|
| [Kubernetes documentation](https://kubernetes.io/docs/) for 1.38 | 7,788 | The facts |
| [Stack Overflow questions](https://huggingface.co/datasets/mcipriano/stackoverflow-kubernetes-questions), up to 2023, without outdated ones | 27,769 | Real problems and fixes |
| [Failing Pods](https://huggingface.co/datasets/Sandeshparjanya/k8s-pod-failure-rca) with events and logs | 1,422 | Recognising a failure |

## What's in it

- **Chat** that explains, finds problems and writes checked YAML. Chats are saved, and you can search and delete them.
- **Interview practice:** it asks a question, compares your answer with a checked one, and asks a follow-up. There are
  [276 questions](api/src/kubelore/interview) about Linux, AWS, Docker, Kubernetes and Terraform.
- **Login** with GitHub, so everyone has their own chats and daily limit. It's optional on your own computer.

## How it works

```
Browser → web (Next.js) → api (FastAPI) → Postgres with pgvector
                              ├→ Google Gemini, or Groq when its limit is reached
                              └→ kubeconform
data (runs once) → fills Postgres
```

1. A small model works out what you need: an explanation, a fix, a file, a quiz, advice about exams, or just a chat.
2. The API searches by meaning and by exact words, combines the results, and drops what isn't about the question.
3. A larger model answers the question, checks the details against what was found, and numbers the sources it used.
4. YAML is checked against the official Kubernetes schemas. If there's a mistake, the model gets one chance to correct it. You always see the result of the check.
5. Every quiz question is answered again by a second model that doesn't see the solution. If they disagree, the question is left out.

The check covers the structure of a file. It can't tell if an image exists, or if a file suits your cluster.

## How good is it?

Tested on recordings of failing Pods that aren't in its data. A second AI compared each answer with the known cause.

| Exam | Right cause found |
|---|---|
| Common failures | 27 of 29 |
| Misleading failures, such as a healthy database next to a broken setting | 11 of 15 |

**These scores are from an older version**, and will be measured again. Since then, a stronger model answers first, and
search results that don't fit the question are ignored. The grading was sometimes generous. The test is in
[`api/evals/failures.py`](api/evals/failures.py).

It's a study and troubleshooting helper, not an authority. Explanations and quizzes are only spot-checked by hand. Check a
command before you use it on a cluster that matters. For an exam, practise on a real cluster too.

The free plans of Google and Groq limit how many questions can be answered each day. When one model's limit is reached,
the next one takes over, and the last one is the weakest.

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

Messages are sent to Google or Groq to be answered, and kept in your own database. On its free plan, Google may use them to
improve its products, and people may read them, so don't paste anything confidential. Likely passwords, tokens, keys and the
values in `Secret` files are replaced with `HIDDEN` first. This uses fixed rules, so it can miss some: check before you paste.

## Tests

```bash
cd api && uv run --group test pytest
cd data && uv run --group test --group build pytest
cd web && npm ci && npm run typecheck && npm test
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
