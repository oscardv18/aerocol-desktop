import { BaseService } from "./BaseService";

export interface Category {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export class CategoryService extends BaseService<Category> {
  tableName = "categories";
}

export const categoryService = new CategoryService();
