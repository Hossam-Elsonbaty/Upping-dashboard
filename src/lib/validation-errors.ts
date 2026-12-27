import type { ApiError } from "./api/client";
import { messages } from "./i18n";

const translations: Record<string, keyof typeof messages.en> = {
  "Choose an image up to 5 MB.": "imageSize",
  "Choose a JPEG, PNG, or WebP image.": "imageType",
  "The image could not be decoded.": "imageDecode",
  "Choose a supported image under 25 megapixels.": "imageDimensions",
  "The image could not be converted to WebP.": "imageConvert",
  "The image could not be resized.": "imageConvert",
  "Send the image as multipart form data.": "imageUploadInvalid",
  "Choose one image to upload.": "imageUploadInvalid",
  "The upload is invalid or exceeds the size limit.": "imageUploadInvalid",
  "Choose one active default variant.": "oneDefault",
  "Select an existing media asset.": "missingMedia",
  "Select an existing entry.": "chooseExisting",
  "Select existing catalog targets.": "chooseExisting",
  "Unknown variant.": "invalidVariant",
};

// The API sends human-readable strings, while the mock sends translation keys.
export function validationFields(error: ApiError) {
  if (error.code === "DUPLICATE_EMAIL") return { email: "duplicateValue" };
  if (error.status === 409 && ["ownAccount", "lastOwner"].includes(error.message)) return { role: error.message };
  if (error.code === "OUT_OF_STOCK") return { qtyDelta: "adjustmentExceeds" };
  if (error.status === 413) return { file: "imageSize" };
  if (!error.fields || error.code !== "VALIDATION_ERROR") return error.fields;
  const result: Record<string, string> = {};
  for (const [field, value] of Object.entries(error.fields)) {
    if (typeof value !== "string") continue;
    let message = Object.hasOwn(messages.en, value) ? value : translations[value];
    if (!message) {
      if (value.endsWith("is already in use.")) message = "duplicateValue";
      else if (/mediaId$/i.test(field)) message = "missingMedia";
      else if (field === "link" || field === "linkTarget") message = "invalidLink";
      else if (/endsAt$/i.test(field)) message = "endAfterStart";
      else if (field === "code") message = "invalidPromoCode";
      else message = "checkForm";
    }
    if (/^(name|title|text|description|alt|variants\.\d+\.label)$/.test(field)) {
      result[field + ".en"] = result[field + ".ar"] = message;
    } else result[field] = message;
  }
  return result;
}
