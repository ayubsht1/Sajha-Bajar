ALTER TABLE "products"
ADD CONSTRAINT "products_stock_nonnegative" CHECK ("stock" >= 0);

ALTER TABLE "product_variants"
ADD CONSTRAINT "product_variants_stock_nonnegative" CHECK ("stock" >= 0);

ALTER TABLE "inventory_movements"
ADD CONSTRAINT "inventory_movements_quantity_valid"
CHECK (
    "quantityDelta" <> 0
    AND "quantityBefore" >= 0
    AND "quantityAfter" >= 0
    AND "quantityAfter" = "quantityBefore" + "quantityDelta"
);