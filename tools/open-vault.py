"""Opens a vault without using any of our code or libsodium.

It follows brain/ARCHITECTURE.md A-002 with separate libraries: argon2-cffi for the
password step, Python's own hashlib and hmac, and PyCryptodome for the cipher. If this
and core agree, the format is what the document says it is, and a phone app written in
another language can open the same vault.

  python3 tools/open-vault.py vault.json "master password"
"""
import base64, hashlib, hmac, json, sys, unicodedata
from argon2.low_level import Type, hash_secret_raw
from Crypto.Cipher import ChaCha20_Poly1305


def unb64(s):
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def bind(*parts):
    return json.dumps(parts, separators=(",", ":"), ensure_ascii=False).encode()


def subkey(master, number):  # libsodium crypto_kdf: keyed BLAKE2b, number as salt, context as personal
    return hashlib.blake2b(b"", digest_size=32, key=master, salt=number.to_bytes(8, "little") + bytes(8),
                           person=b"passvlt1" + bytes(8)).digest()


def decrypt(key, nonce, ct, ad):
    cipher = ChaCha20_Poly1305.new(key=key, nonce=nonce)  # a 24-byte nonce selects XChaCha20
    cipher.update(ad)
    return cipher.decrypt_and_verify(ct[:-16], ct[-16:])


def open_vault(vault, password):
    h, kdf, key = vault["header"], vault["header"]["kdf"], vault["header"]["key"]
    assert (h["format"], h["version"], kdf["alg"]) == ("password-vault", 1, "argon2id13")
    master = hash_secret_raw(unicodedata.normalize("NFKC", password).encode(), unb64(kdf["salt"]),
                             time_cost=kdf["passes"], memory_cost=kdf["memKiB"], parallelism=1,
                             hash_len=32, type=Type.ID)
    nonce, ct = unb64(key["nonce"]), unb64(key["ct"])
    ad = bind("vault/key", 1, h["vaultId"], kdf["alg"], kdf["passes"], kdf["memKiB"], kdf["salt"])
    tag = hmac.new(subkey(master, 2), nonce + ct + ad, hashlib.sha512).digest()[:32]
    if not hmac.compare_digest(tag, unb64(key["commit"])):
        raise SystemExit("wrong password")
    vault_key = decrypt(subkey(master, 1), nonce, ct, ad)
    for r in vault["items"]:
        plain = decrypt(vault_key, unb64(r["nonce"]), unb64(r["ct"]), bind("vault/item", 1, h["vaultId"], r["id"], r["rev"]))
        yield json.loads(plain[: plain.rindex(b"\x80")])


if __name__ == "__main__":
    for item in open_vault(json.load(open(sys.argv[1])), sys.argv[2]):
        print(json.dumps({k: item[k] for k in ("type", "title", "note", "fields")}, ensure_ascii=False)[:200])
