from alembic import context
from db import Base, config, engine
import models

if context.is_offline_mode():
    context.configure(url=config.database_url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    if engine is None:
        raise RuntimeError("Configure DATABASE_URL before running migrations")
    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
