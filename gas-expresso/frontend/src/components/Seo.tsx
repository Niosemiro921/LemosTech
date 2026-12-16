import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_URL = 'https://gas-expresso-api-si07.onrender.com';
const DEFAULT_DESCRIPTION = 'Peça gás em Angola e acompanhe a entrega: escolha a botija, defina o endereço, veja o preço antes de confirmar e acompanhe o pedido.';

type SeoMeta = {
  title: string;
  description: string;
  indexable: boolean;
};

const PUBLIC_PAGES: Record<string, SeoMeta> = {
  '/': {
    title: 'Gás Expresso | Entrega de gás em Angola',
    description: DEFAULT_DESCRIPTION,
    indexable: true,
  },
  '/acesso': {
    title: 'Áreas da plataforma: Cliente, Entregador, Empresa e Admin | Gás Expresso',
    description: 'Escolha a sua área no Gás Expresso: peça gás como cliente, candidate-se como entregador, registe a sua empresa parceira ou aceda à administração.',
    indexable: true,
  },
  '/seguranca-gpl': {
    title: 'Segurança do GPL | Gás Expresso',
    description: 'Orientações de segurança no manuseamento de GPL e canal para reportar incidentes durante a entrega de gás em Angola.',
    indexable: true,
  },
  '/registar/customer': {
    title: 'Criar conta de cliente | Gás Expresso',
    description: 'Crie a sua conta de cliente no Gás Expresso para pedir gás e acompanhar a entrega em Angola.',
    indexable: true,
  },
  '/registar/driver': {
    title: 'Candidatura a entregador | Gás Expresso',
    description: 'Candidate-se a entregador do Gás Expresso e integre a rede de entregas de gás em Angola após aprovação.',
    indexable: true,
  },
  '/registar/empresa': {
    title: 'Registar empresa parceira | Gás Expresso',
    description: 'Registe a sua empresa parceira no Gás Expresso e opere entregas de gás em Angola após aprovação.',
    indexable: true,
  },
};

function resolveMeta(pathname: string): SeoMeta {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  const publicPage = PUBLIC_PAGES[normalized];
  if (publicPage) return publicPage;
  if (normalized === '/login' || normalized === '/entrar') {
    return {
      title: 'Entrar | Gás Expresso',
      description: 'Entre na sua conta do Gás Expresso para pedir gás, acompanhar entregas ou gerir a sua operação.',
      indexable: false,
    };
  }
  return {
    title: 'Gás Expresso | Entrega de gás em Angola',
    description: DEFAULT_DESCRIPTION,
    indexable: false,
  };
}

function upsertMeta(selector: string, attributes: Record<string, string>) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.appendChild(element);
  }
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
}

function upsertCanonical(href: string | null) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/** Atualiza título, descrição, robots e canonical conforme a rota atual. */
export function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = resolveMeta(pathname);
    const normalized = pathname.replace(/\/+$/, '') || '/';
    const robots = meta.indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow';
    const canonical = meta.indexable ? `${SITE_URL}${normalized === '/' ? '/' : normalized}` : null;

    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: 'description', content: meta.description });
    upsertMeta('meta[name="robots"]', { name: 'robots', content: robots });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: meta.title });
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: meta.description });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: canonical ?? `${SITE_URL}/` });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: meta.description });
    upsertCanonical(canonical);
  }, [pathname]);

  return null;
}
