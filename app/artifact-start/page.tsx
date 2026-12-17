import type { Metadata } from 'next';
import StarterChooser from './StarterChooser';

export const metadata: Metadata = { title: 'Choose your beginning | PHYSI Learn' };

export default function ArtifactStartPage() { return <StarterChooser />; }
