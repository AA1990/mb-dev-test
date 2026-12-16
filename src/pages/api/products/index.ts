import { getDBConnection } from "@/database/database";
import { createProduct } from "@/database/products";
import { matchesAlbumTitle, validateNewProduct } from "@/domain/product";
import { fetchAlbumTitles } from "@/server/albums";
import { allowMethods, sendError } from "@/server/http";
import CustomError, { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

// Cheapest checks first: the payload, then the external albums service, then the database.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["POST"])) {
    return;
  }
  try {
    const product = validateNewProduct(req.body);
    if (!matchesAlbumTitle(product.description, await fetchAlbumTitles())) {
      throw new CustomError(RESPONSE_CODES.BAD_REQUEST, `The description "${product.description}" does not match any album title.`);
    }
    const created = await createProduct(getDBConnection(), product);
    res.status(RESPONSE_CODES.CREATED).json(created);
  } catch (error) {
    sendError(res, "Error creating the product", error);
  }
}
