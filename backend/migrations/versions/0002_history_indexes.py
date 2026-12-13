from alembic import op

revision = "0002_history_indexes"
down_revision = "0001_stockflow"
branch_labels = None
depends_on = None

def upgrade():
    op.create_index("ix_movements_created_id", "stock_movements", ["created_at", "id"])
    op.create_index("ix_movements_product_created_id", "stock_movements", ["product_id", "created_at", "id"])

def downgrade():
    op.drop_index("ix_movements_product_created_id", table_name="stock_movements")
    op.drop_index("ix_movements_created_id", table_name="stock_movements")
