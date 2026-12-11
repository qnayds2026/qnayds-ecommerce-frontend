export function optimizedImage(url, width = 600) {
  if (!url || !url.includes('res.cloudinary.com')) return url

  return url.replace(
    '/image/upload/',
    `/image/upload/f_auto,q_auto,c_limit,w_${width}/`
  )
}