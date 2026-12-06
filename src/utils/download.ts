export function buildDownloadUrl(rawUrl: string, template: string): string {
  const source = rawUrl.trim()
  const rule = template.trim()
  if (!source || !rule) return source
  if (rule.includes('{url}')) return rule.replaceAll('{url}', source)
  if (rule.includes('{URL}')) return rule.replaceAll('{URL}', source)
  const separator = rule.includes('?') ? '&' : '?'
  return `${rule}${separator}url=${encodeURIComponent(source)}`
}
