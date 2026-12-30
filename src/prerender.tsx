import { renderToStaticMarkup } from 'react-dom/server';
import { PlainPortfolio } from './fallback/PlainPortfolio';

export const html = () => renderToStaticMarkup(<PlainPortfolio />);
