import Decimal from 'decimal.js';

export function formatResultValue(valStr: string, decimalPlaces = 6, engineering = false): string {
  try {
    const d = new Decimal(valStr);

    if (engineering) {
      return d.toExponential(decimalPlaces);
    }

    if (d.isInteger()) {
      return d.toString();
    }

    // Limit decimal places according to settings
    return d.toFixed(decimalPlaces).replace(/\.?0+$/, '');
  } catch {
    return valStr;
  }
}

export function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
  } else {
    // Fallback
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.left = '-999999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      textArea.remove();
      return Promise.resolve(true);
    } catch {
      textArea.remove();
      return Promise.resolve(false);
    }
  }
}
