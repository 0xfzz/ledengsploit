import type { ComponentType } from 'react';
import {
  Shield,
  Search,
  Activity,
  Zap,
  Layers,
  Cpu,
  Layout,
  Database,
  Terminal,
  Settings,
  Trash2,
  Rocket,
  Edit2,
  User,
} from 'lucide-react';

const icons: Record<string, ComponentType<{ size?: number; color?: string; fill?: string }>> = {
  search: Search,
  activity: Activity,
  shield: Shield,
  layers: Layers,
  cpu: Cpu,
  database: Database,
  terminal: Terminal,
  layout: Layout,
  settings: Settings,
  zap: Zap,
  trash: Trash2,
  edit: Edit2,
  rocket: Rocket,
  user: User,
};

type IconMapProps = {
  name: string;
  size?: number;
  color?: string;
  fill?: string;
};

export function IconMap({ name, size = 14, color, fill }: IconMapProps) {
  const Icon = icons[name] ?? Terminal;
  return <Icon size={size} color={color} fill={fill} />;
}
