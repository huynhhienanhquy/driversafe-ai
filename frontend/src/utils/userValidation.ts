export function validatePasswordStrength(password: string) {
  if (password.length < 8 || password.length > 128) {
    return 'Mật khẩu phải dài từ 8 đến 128 ký tự.';
  }
  if (!/[A-Z]/.test(password)) return 'Mật khẩu phải có ít nhất 1 chữ hoa.';
  if (!/[a-z]/.test(password)) return 'Mật khẩu phải có ít nhất 1 chữ thường.';
  if (!/[0-9]/.test(password)) return 'Mật khẩu phải có ít nhất 1 chữ số.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Mật khẩu phải có ít nhất 1 ký tự đặc biệt.';
  return null;
}

export function validPhone(value: string) {
  return /^[0-9+]{6,20}$/.test(value.trim());
}
