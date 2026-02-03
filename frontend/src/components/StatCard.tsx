import React from 'react';
import clsx from 'clsx';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  trend?: number;
  trendLabel?: string;
  icon?: React.ReactNode;
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

const StatCard: React.FC<StatCardProps> = ({ title, value, trend, trendLabel, icon, color = 'primary' }) => {
  const isPositive = trend && trend > 0;
  
  const colorMap = {
    primary: 'text-primary bg-primary/10',
    secondary: 'text-secondary bg-secondary/10',
    success: 'text-success bg-success/10',
    warning: 'text-warning bg-warning/10',
    danger: 'text-danger bg-danger/10',
  };

  return (
    <div className="bg-surface rounded-lg p-6 shadow-sm border border-border hover:shadow-md hover:-translate-y-0.5 transition-all duration-300">
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-sm text-slate-500 font-medium mb-1">{title}</p>
          <h3 className="text-2xl font-bold text-slate-800">{value}</h3>
        </div>
        {icon && (
          <div className={clsx("p-2 rounded-lg", colorMap[color])}>
            {icon}
          </div>
        )}
      </div>
      
      {trend !== undefined && (
        <div className="flex items-center gap-2 text-sm">
          <span className={clsx(
            "flex items-center font-medium",
            isPositive ? "text-success" : "text-danger"
          )}>
            {isPositive ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
            {Math.abs(trend)}%
          </span>
          <span className="text-slate-400">{trendLabel || '较上月'}</span>
        </div>
      )}
    </div>
  );
};

export default StatCard;
