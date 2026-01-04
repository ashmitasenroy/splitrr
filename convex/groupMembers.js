import { defineTable } from "convex/server";
import { v } from "convex/values";

export default defineTable({
  groupId: v.id("groups"),
  userId: v.id("users"),
});
