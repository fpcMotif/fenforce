import { CHART_MOTION_CONFIG } from '@/page-layout/widgets/graph/constants/ChartMotionConfig';
import { GraphWidgetLegendDot } from '@/page-layout/widgets/graph/components/GraphWidgetLegendDot';
import { useUsageValueFormatter } from '@/settings/usage/hooks/useUsageValueFormatter';
import { ResponsivePie } from '@nivo/pie';
import { useTheme } from 'twenty-ui/theme';

import styles from './UsagePieChart.module.css';

type UsagePieChartDatum = {
  id: string;
  value: number;
  color: string;
};

type UsagePieChartProps = {
  data: UsagePieChartDatum[];
};

export const UsagePieChart = ({ data }: UsagePieChartProps) => {
  const theme = useTheme();
  const { formatUsageValue } = useUsageValueFormatter();

  return (
    <div className={styles.container}>
      <ResponsivePie
        data={data}
        margin={{ top: 20, right: 80, bottom: 20, left: 80 }}
        innerRadius={0.6}
        padAngle={0.5}
        cornerRadius={2}
        colors={data.map((item) => item.color)}
        enableArcLabels={false}
        enableArcLinkLabels={true}
        arcLinkLabelsSkipAngle={10}
        arcLinkLabelsTextColor={theme.font.color.secondary}
        arcLinkLabelsColor={{ from: 'color' }}
        arcLinkLabelsDiagonalLength={10}
        arcLinkLabelsStraightLength={10}
        animate
        motionConfig={CHART_MOTION_CONFIG}
        tooltip={({ datum }) => (
          <div className={styles.tooltip}>
            <div className={styles.tooltipRow}>
              <GraphWidgetLegendDot color={datum.color} />
              <span className={styles.tooltipLabel}>{String(datum.id)}</span>
              <span className={styles.tooltipValue}>
                {formatUsageValue(datum.value)}
              </span>
            </div>
          </div>
        )}
      />
    </div>
  );
};
