"""
Administrator tool for provisioning fleet owner (`business_owner`) accounts.

Public registration only creates customers, so elevated accounts are created
(or existing users are promoted) from the server console:

    python -m app.create_owner owner@example.lt "Vardas Pavarde"

The password is read interactively and never echoed or logged.
"""

import argparse
import getpass
import sys

from app import models  # noqa: F401 - registers models
from app.database import Base, SessionLocal, engine
from app.models.session import UserSession
from app.models.user import User
from app.services.auth_service import hash_password


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or promote a SharanRent fleet owner account.")
    parser.add_argument("email")
    parser.add_argument("full_name")
    args = parser.parse_args()

    email = args.email.strip().lower()
    full_name = args.full_name.strip()
    if "@" not in email or len(full_name) < 2:
        print("Invalid email or full name.", file=sys.stderr)
        return 1

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).first()
        if user is not None:
            user.role = "business_owner"
            # Privilege change: invalidate existing sessions so a new session ID is issued at next login.
            db.query(UserSession).filter(UserSession.user_id == user.id).delete()
            db.commit()
            print(f"User {email} promoted to business_owner.")
            return 0

        password = getpass.getpass("Password (min 8 chars): ")
        if len(password) < 8 or len(password) > 128:
            print("Password must be 8-128 characters.", file=sys.stderr)
            return 1
        if password != getpass.getpass("Repeat password: "):
            print("Passwords do not match.", file=sys.stderr)
            return 1

        db.add(
            User(
                email=email,
                hashed_password=hash_password(password),
                full_name=full_name,
                role="business_owner",
            )
        )
        db.commit()
        print(f"Fleet owner {email} created.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
