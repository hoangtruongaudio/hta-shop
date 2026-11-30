import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { randomBytes, pbkdf2Sync } from 'node:crypto';
import path from 'node:path';
export function localAdmin(directory) {
  mkdirSync(directory,{recursive:true});
  const file=path.join(directory,'admin-secret.json');
  if (existsSync(file)) return JSON.parse(readFileSync(file,'utf8'));
  const password=randomBytes(12).toString('base64url'),salt=randomBytes(24).toString('hex'),secret=randomBytes(32).toString('hex');
  const auth={salt,secret,passwordHash:pbkdf2Sync(password,salt,120000,32,'sha256').toString('hex')};
  writeFileSync(file,JSON.stringify(auth),{mode:0o600,flag:'wx'});
  writeFileSync(path.join(directory,'MAT-KHAU-QUAN-TRI.txt'),`Quản trị: mở /quan-tri trên web đang chạy.\nMật khẩu: ${password}\n\nGiữ riêng thư mục .data; không tải lên hosting, GitHub hoặc gửi cho khách.\n`,{mode:0o600,flag:'wx'});
  return auth;
}
