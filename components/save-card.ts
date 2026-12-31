import type { Line } from "./card-text";

const W = 390;
const H = 554;
const SCALE = 3;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => fail(new Error("image"));
    img.src = src;
  });
}

/** 카드 앞면을 사진 한 장으로 그린다. 글자는 화면에 올라온 글꼴을 그대로 쓰려고 직접 쓴다. */
export async function drawCard(art: SVGSVGElement, lines: Line[]): Promise<Blob> {
  const copy = art.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(334 * SCALE));
  copy.setAttribute("height", String(540 * SCALE));
  copy.removeAttribute("class");
  const picture = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`);

  const sans = '"Pretendard Variable", Pretendard, sans-serif';
  const title = '"Bagel Fat One", sans-serif';
  await Promise.all([
    ...lines.map((l) => document.fonts.load(`${l.weight} ${l.size}px ${sans}`, l.text)),
    document.fonts.load(`600 14px ${sans}`, "출처 GenRank.com"),
    document.fonts.load(`400 21px ${title}`, "아무거나"),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#FFE691";
  ctx.fillRect(0, 0, W, H);

  const card = new Path2D();
  card.roundRect(26, 26, 338, 468, 16);
  ctx.save();
  ctx.clip(card);
  ctx.fillStyle = "#FFFBEB";
  ctx.fillRect(24, 24, 342, 472);
  ctx.drawImage(picture, 28, 28, 334, 540);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#1C1A14";
  ctx.stroke(card);

  ctx.fillStyle = "#1C1A14";
  const write = (text: string, x: number, middle: number, font: string, size: number, align: CanvasTextAlign = "left", tight = 0.04) => {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.letterSpacing = `${-size * tight}px`;
    const m = ctx.measureText("가");
    ctx.fillText(text, x, middle + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  for (const l of lines) write(l.text, 28 + l.x, 28 + l.y + l.height / 2, `${l.weight} ${l.size}px ${sans}`, l.size);
  write("아무거나", 24, 524, `400 21px ${title}`, 21, "left", 0);
  write("출처 GenRank.com", W - 24, 524, `600 14px ${sans}`, 14, "right", 0.02);

  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("blob"))), "image/png"));
}

/** 휴대폰은 공유 창의 "이미지 저장"으로, 컴퓨터는 내려받기로. 둘 다 막힌 앱 안 브라우저면 "show" */
export async function keepPhoto(blob: Blob, name: string): Promise<"saved" | "cancelled" | "show"> {
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  if (window.matchMedia("(pointer: coarse)").matches) {
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return "saved";
      } catch (e) {
        if ((e as Error).name === "AbortError") return "cancelled";
      }
    }
    return "show";
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return "saved";
}
