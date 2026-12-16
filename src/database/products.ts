import { Pool } from "pg";
import { NewProduct, resolveTags, Tag } from "@/domain/product";

export interface CreatedProduct extends Omit<NewProduct, "tags"> {
  productId: number;
  tags: string[];
}

// The product and its tag links are stored in one transaction: unknown tags or any failure store nothing (AC12).
export async function createProduct(pool: Pick<Pool, "connect">, product: NewProduct): Promise<CreatedProduct> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // The tag catalogue is small, so it is read whole: the error for unknown tags can list the valid ones.
    const existing = await client.query<{ tag_id: number; name: string }>("SELECT tag_id, name FROM tags");
    const tags = resolveTags(
      product.tags,
      existing.rows.map((row): Tag => ({ tagId: row.tag_id, name: row.name }))
    );
    const inserted = await client.query<{ product_id: number }>(
      "INSERT INTO products (model, description, year, gears) VALUES ($1, $2, $3, $4) RETURNING product_id",
      [product.model, product.description, product.year, product.gears]
    );
    const productId = inserted.rows[0].product_id;
    if (tags.length > 0) {
      await client.query(
        "INSERT INTO products_tags (product_id, tag_id) SELECT $1, UNNEST($2::int[])",
        [productId, tags.map((tag) => tag.tagId)]
      );
    }
    await client.query("COMMIT");
    return { productId, ...product, tags: tags.map((tag) => tag.name) };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
