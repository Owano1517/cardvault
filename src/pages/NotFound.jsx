import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { EmptyState, useTitle } from '../components/ui';

export default function NotFound({ title = 'Page not found', body = "We couldn't find what you were looking for." }) {
  useTitle(title);
  return <EmptyState icon={SearchX} title={title} body={body} action={<Link to="/collection" className="btn-ghost">Back to collection</Link>} />;
}
