import { useEffect } from 'react'

export const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? 'https://d3f2v11kh1v87k.cloudfront.net'
const SITE_NAME = 'Lastro'

type SeoProps = { title: string; description: string; path: string; noindex?: boolean }

const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

const setCanonical = (href: string) => {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

export const useSeo = ({ title, description, path, noindex = false }: SeoProps) => {
  useEffect(() => {
    const full = title === SITE_NAME ? title : `${title} | ${SITE_NAME}`
    const url = `${SITE_URL}${path}`
    document.title = full
    setMeta('name', 'description', description)
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow')
    setMeta('property', 'og:title', full)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', url)
    setMeta('name', 'twitter:title', full)
    setMeta('name', 'twitter:description', description)
    setCanonical(url)
  }, [title, description, path, noindex])
}

export const Seo = (props: SeoProps) => {
  useSeo(props)
  return null
}
