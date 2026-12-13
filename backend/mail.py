import smtplib
from email.message import EmailMessage
from sqlalchemy import select
from db import Session, config
from models import Outbox

def deliver():
    if config.email_mode == "disabled":
        return
    with Session() as db:
        ids = list(db.scalars(select(Outbox.id).where(Outbox.status.in_(["pending", "failed"])).order_by(Outbox.id).limit(100)))
        db.rollback()
        for event_id in ids:
            event = db.scalar(select(Outbox).where(Outbox.id == event_id).with_for_update())
            if event.status not in {"pending", "failed"}:
                db.rollback()
                continue
            event.attempts += 1
            try:
                if config.email_mode == "local":
                    event.status = "simulated"
                elif config.email_mode == "smtp" and config.smtp_host and config.smtp_from:
                    message = EmailMessage()
                    message["From"] = config.smtp_from
                    message["To"] = event.recipient
                    message["Subject"] = event.subject
                    message.set_content(event.body)
                    with smtplib.SMTP(config.smtp_host, config.smtp_port, timeout=10) as client:
                        if config.smtp_tls:
                            client.starttls()
                        if config.smtp_username:
                            client.login(config.smtp_username, config.smtp_password)
                        client.send_message(message)
                    event.status = "sent"
                else:
                    raise ValueError("SMTP configuration is incomplete")
                event.last_error = ""
            except (OSError, smtplib.SMTPException, ValueError) as error:
                event.status = "failed"
                event.last_error = type(error).__name__
            db.commit()

if __name__ == "__main__":
    deliver()
