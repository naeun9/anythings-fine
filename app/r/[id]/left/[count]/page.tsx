import { preview } from "../../room";

export { default } from "../../page";

/** 주소의 숫자는 미리보기를 새로 받게 하려고 붙인 것이고, 글에는 지금 남은 인원을 쓴다. */
export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => preview((await params).id, "left");
