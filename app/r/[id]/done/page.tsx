import { preview } from "../room";

export { default } from "../page";

export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => preview((await params).id, "done");
