import React, { useRef } from 'react';
import ReactECharts from 'echarts-for-react';
import * as echarts from 'echarts';

interface RealTimeChartProps {
  title: string;
  data: number[];
  color?: string;
  height?: number;
}

const RealTimeChart: React.FC<RealTimeChartProps> = ({ title, data, color = '#2563EB', height = 300 }) => {
  const chartRef = useRef<ReactECharts>(null);

  const option = {
    title: {
      text: title,
      left: '0',
      textStyle: {
        fontSize: 16,
        fontWeight: 600,
        color: '#0F172A'
      }
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross',
        label: {
          backgroundColor: '#6a7985'
        }
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      containLabel: true
    },
    dataZoom: [
      {
        type: 'inside',
        start: 0,
        end: 100
      },
      {
        start: 0,
        end: 100,
        height: 20,
        bottom: 10,
        handleIcon: 'path://M10.7,11.9v-1.3H9.3v1.3c-4.9,0.3-8.8,4.4-8.8,9.4c0,5,3.9,9.1,8.8,9.4v1.3h1.3v-1.3c4.9-0.3,8.8-4.4,8.8-9.4C19.5,16.3,15.6,12.2,10.7,11.9z M13.3,24.4H6.7V23h6.6V24.4z M13.3,19.6H6.7v-1.4h6.6V19.6z',
        handleSize: '80%',
        handleStyle: {
          color: '#fff',
          shadowBlur: 3,
          shadowColor: 'rgba(0, 0, 0, 0.6)',
          shadowOffsetX: 2,
          shadowOffsetY: 2
        }
      }
    ],
    xAxis: [
      {
        type: 'category',
        boundaryGap: false,
        data: Array.from({ length: data.length }, (_, i) => i.toString()),
        show: false
      }
    ],
    yAxis: [
      {
        type: 'value',
        splitLine: {
          lineStyle: {
            color: '#E2E8F0',
            type: 'dashed'
          }
        }
      }
    ],
    series: [
      {
        name: title,
        type: 'line',
        stack: 'Total',
        smooth: true,
        lineStyle: {
          width: 0
        },
        showSymbol: false,
        areaStyle: {
          opacity: 0.8,
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            {
              offset: 0,
              color: color
            },
            {
              offset: 1,
              color: 'rgba(255, 255, 255, 0.1)'
            }
          ])
        },
        emphasis: {
          focus: 'series'
        },
        data: data
      }
    ]
  };

  return (
    <div className="bg-surface rounded-lg p-6 shadow-sm border border-border">
      <ReactECharts 
        ref={chartRef}
        option={option} 
        style={{ height: height }} 
        theme="macarons"
      />
    </div>
  );
};

export default RealTimeChart;
