"""Train and export a compact English incident-question classifier. Run from project root."""
from pathlib import Path
import json
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB

examples = {
    "runtime": ["which runtime version was running", "what python version is deployed", "show me the interpreter at the outage", "what changed in production", "what build did prod use", "tell me the current release", "which python did staging use", "what was running then", "what was installed at the incident", "what version is payments on", "runtime now", "which version ran earlier"],
    "evidence": ["what is your source", "why do you believe this", "show the evidence for the answer", "which record supports this", "where did this information come from", "who reported the version", "show me the conflicting reports", "why is that trusted", "where is the proof", "cite the deployment record", "which sources disagree", "what evidence backs this conclusion"],
    "dependencies": ["who depends on this service", "which services are downstream", "what is the impact on consumers", "show dependencies", "what calls the payments service", "which workers rely on the api", "what could be affected by a rollback", "show dependent applications", "where does a change propagate", "which jobs consume this runtime", "what relies on this component", "show affected services"],
    "unsupported": ["what is the weather today", "write a poem", "why did the system crash", "what caused the outage", "how much revenue was lost", "show error rates", "how do i fix the incident", "what is the database password", "tell me a joke", "who is on call", "what was the latency", "what is the cpu load", "show memory usage", "what city is this", "what is java version", "how many requests failed"]
}
texts, labels = [], []
for label, rows in examples.items():
    for row in rows:
        texts.append(row)
        labels.append(label)
vec = CountVectorizer(token_pattern=r"[a-z]+")
counts = vec.fit_transform(texts)
model = MultinomialNB(alpha=0.4).fit(counts, labels)
out = dict(labels=list(model.classes_), vocab=vec.vocabulary_, weights=model.feature_log_prob_.round(6).tolist(), priors=model.class_log_prior_.round(6).tolist())
Path("dist/model.js").write_text("export const model = " + json.dumps(out, separators=(",", ":")) + ";\n")

# Scope normalization for incident notes. Runtime and clock spans use typed parsers.
# Train independent document classifiers because some notes provide only one scope field.
scope_phrases = {
    "service": {
        "payments": ["payments api", "payment processor", "pay svc", "charge processor", "payments runtime", "payment worker", "payment service", "payments"],
        "checkout": ["checkout api", "cart checkout", "checkout frontend", "order checkout service", "checkout runtime", "checkout worker", "checkout"],
        "unspecified": ["runtime", "interpreter", "service", "api host", "runtime process", "worker", "python process", "host"],
    },
    "env": {
        "production": ["production", "prod cluster", "live environment", "customer-facing tier", "live cluster", "prod", "live tier"],
        "staging": ["staging", "preprod cluster", "stage", "pre-production", "staging tier", "preprod", "preproduction"],
        "unspecified": ["instance", "runtime", "server", "interpreter", "host", "application", "service"],
    },
}
scope_models = {}
for field, groups in scope_phrases.items():
    rows = [(pattern.format(alias), label) for label, aliases in groups.items()
            for alias in aliases for pattern in ["{} switched interpreter", "observed {} on python", "recovered journal for {}", "deploy to {} completed", "{} rolled back"]]
    v = CountVectorizer(token_pattern=r"[a-z]+")
    x = v.fit_transform([row[0] for row in rows])
    m = MultinomialNB(alpha=.15).fit(x,[row[1] for row in rows])
    scope_models[field] = dict(labels=list(m.classes_), vocab=v.vocabulary_, weights=m.feature_log_prob_.round(6).tolist(), priors=m.class_log_prior_.round(6).tolist())
with Path("dist/model.js").open("a") as output:
    output.write("export const scopeModels = "+json.dumps(scope_models,separators=(",",":"))+";\n")
