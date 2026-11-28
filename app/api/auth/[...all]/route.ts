import { getAuth, handleAuthPost } from "@/lib/auth/server";
export async function GET(request: Request) {return getAuth().handler(request);}
export const POST = handleAuthPost;
