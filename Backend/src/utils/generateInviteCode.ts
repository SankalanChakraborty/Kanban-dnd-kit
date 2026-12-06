import { randomInt } from "crypto";

const codeChars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const generateInviteCode = (length = 8): string => {
  let code = "";
  for (let i = 0; i < length; i++) {
    code += codeChars[randomInt(codeChars.length)];
  }
  return code;
};

export default generateInviteCode;
