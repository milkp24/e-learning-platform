/** ตัดแท็ก HTML ออกให้เหลือข้อความล้วน ใช้กับคำอธิบายสั้นที่แสดงเป็นบรรทัดเดียว (เช่น คำอธิบาย EP) */
export function plainText(value) {
  if (!value || typeof value !== "string") return value || "";
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
