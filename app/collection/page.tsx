import type { Metadata } from 'next';
import Collection from './Collection';

export const metadata: Metadata = { title: 'My collection | PHYSI Learn' };
export default function CollectionPage() { return <Collection />; }
