"""Basit, kural tabanlı konu etiketleme: başlık ve özette anahtar kelime arar."""
import re

# slug -> (görünen ad, anahtar kelimeler)
TAGS: dict[str, tuple[str, list[str]]] = {
    "hata-duzeltme": (
        "Hata düzeltme",
        ["error correction", "error-correct", "surface code", "logical qubit",
         "fault-tolerant", "fault tolerant", "decoder", "stabilizer code", "qec"],
    ),
    "algoritmalar": (
        "Algoritmalar",
        ["algorithm", "quantum walk", "grover", "shor", "variational", "qaoa",
         "vqe", "adiabatic", "query complexity", "speedup", "oracle"],
    ),
    "donanim": (
        "Donanım",
        ["superconducting", "transmon", "trapped ion", "trapped-ion", "ion trap",
         "neutral atom", "photonic", "spin qubit", "quantum control", "hardware",
         "cryogenic", "fabricat", "coherence time"],
    ),
    "kriptografi": (
        "Kriptografi",
        ["cryptograph", "key distribution", "qkd", "post-quantum", "encryption",
         "security", "randomness"],
    ),
    "simulasyon": (
        "Simülasyon",
        ["simulation", "simulating", "hamiltonian", "many-body", "tensor network",
         "matrix product", "matrix-product", "dmrg", "quantum chemistry",
         "imaginary-time"],
    ),
    "kuantum-ml": (
        "Kuantum ML",
        ["machine learning", "neural network", "quantum learning", "kernel method",
         "classifier", "lstm", "generative model"],
    ),
}

_PATTERNS = {
    slug: re.compile("|".join(r"\b" + re.escape(k) for k in words), re.IGNORECASE)
    for slug, (_, words) in TAGS.items()
}


def tag_text(title: str, summary: str | None) -> list[str]:
    text = f"{title} {summary or ''}"
    return [slug for slug, pat in _PATTERNS.items() if pat.search(text)]


def tag_items(items: list[dict]) -> list[dict]:
    for it in items:
        it["tags"] = tag_text(it["title"], it.get("summary"))
    return items


def tag_label(slug: str) -> str:
    return TAGS.get(slug, (slug, []))[0]
