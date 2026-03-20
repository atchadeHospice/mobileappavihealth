import { useColor } from '@/hooks/useColor';
import { useEffect, useState } from 'react';
import { LayoutChangeEvent, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

// Animated SVG Components
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface ChartConfig {
  width?: number;
  height?: number;
  padding?: number;
  showGrid?: boolean;
  showLabels?: boolean;
  animated?: boolean;
  duration?: number;
}

export interface StackedAreaDataPoint {
  x: number;
  y: number[];
  label?: string;
}

type Props = {
  data: StackedAreaDataPoint[];
  colors?: string[];
  config?: ChartConfig;
  style?: ViewStyle;
  categories?: string[];
};

// Utility function to create smooth path
const createSmoothPath = (points: { x: number; y: number }[]): string => {
  if (points.length === 0) return '';

  let path = `M${points[0].x},${points[0].y}`;

  for (let i = 1; i < points.length; i++) {
    const prevPoint = points[i - 1];
    const currentPoint = points[i];
    const cpx = (prevPoint.x + currentPoint.x) / 2;
    const cpy = prevPoint.y;
    path += ` Q${cpx},${cpy} ${currentPoint.x},${currentPoint.y}`;
  }

  return path;
};

const createAreaPath = (
  topPoints: { x: number; y: number }[],
  bottomPoints: { x: number; y: number }[]
): string => {
  if (topPoints.length === 0 || bottomPoints.length === 0) return '';

  // Create the top curve
  const topPath = createSmoothPath(topPoints);

  // Create the bottom curve (reversed order for proper path closure)
  const reversedBottomPoints = [...bottomPoints].reverse();

  // Start the area path with the top curve
  let areaPath = topPath;

  // Add line to the last bottom point
  areaPath += ` L${reversedBottomPoints[0].x},${reversedBottomPoints[0].y}`;

  // Add the bottom curve
  if (reversedBottomPoints.length > 1) {
    for (let i = 1; i < reversedBottomPoints.length; i++) {
      const prevPoint = reversedBottomPoints[i - 1];
      const currentPoint = reversedBottomPoints[i];
      const cpx = (prevPoint.x + currentPoint.x) / 2;
      const cpy = prevPoint.y;
      areaPath += ` Q${cpx},${cpy} ${currentPoint.x},${currentPoint.y}`;
    }
  }

  // Close the path
  areaPath += ' Z';

  return areaPath;
};

const AreaSeries = ({
  seriesIndex, stackedData, maxValue, chartHeight, innerChartWidth,
  padding, height, animationProgress, seriesColors
}: any) => {
  const safeMax = maxValue > 0 ? maxValue : 1;
  const topPoints = stackedData.map((point: any, pointIndex: number) => ({
    x: padding + (stackedData.length > 1 ? (pointIndex / (stackedData.length - 1)) * innerChartWidth : innerChartWidth / 2),
    y: padding + ((safeMax - point.cumulative[seriesIndex]) / safeMax) * chartHeight,
  }));

  const bottomPoints = stackedData.map((point: any, pointIndex: number) => ({
    x: padding + (stackedData.length > 1 ? (pointIndex / (stackedData.length - 1)) * innerChartWidth : innerChartWidth / 2),
    y: height - padding,
  }));

  const areaPath = createAreaPath(topPoints, bottomPoints);

  const areaAnimatedProps = useAnimatedProps(() => ({
    opacity: animationProgress.value * (seriesIndex === 0 ? 1 : 0.7),
  }));

  return (
    <AnimatedPath
      d={areaPath}
      fill={`url(#areaGradient-${seriesIndex})`}
      stroke={seriesColors[seriesIndex]}
      strokeWidth={1}
      animatedProps={areaAnimatedProps}
    />
  );
};

export const StackedAreaChart = ({
  data,
  colors = [],
  config = {},
  style,
  categories = [],
}: Props) => {
  const [containerWidth, setContainerWidth] = useState(300);

  const {
    height = 200,
    padding = 34, // Augmenté pour laisser de la place aux labels (Y)
    showGrid = true,
    showLabels = true,
    animated = true,
    duration = 1000,
  } = config;

  const chartWidth = containerWidth || config.width || 300;

  const primaryColor = useColor('primary');
  const mutedColor = useColor('mutedForeground');

  const animationProgress = useSharedValue(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width: measuredWidth } = event.nativeEvent.layout;
    if (measuredWidth > 0) {
      setContainerWidth(measuredWidth);
    }
  };

  useEffect(() => {
    if (animated) {
      animationProgress.value = withTiming(1, { duration });
    } else {
      animationProgress.value = 1;
    }
  }, [data, animated, duration]);

  if (!data.length) return null;

  // Calculate stacked totals and max value
  const stackedData = data.map((point) => {
    const cumulative = point.y.reduce((acc, val, idx) => {
      acc.push((acc[acc.length - 1] || 0) + val);
      return acc;
    }, [] as number[]);
    return { ...point, cumulative };
  });

  const maxValue = Math.max(
    ...stackedData.map((d) => Math.max(...d.cumulative))
  );
  const seriesCount = data[0]?.y.length || 0;

  const innerChartWidth = chartWidth - padding * 2;
  const chartHeight = height - padding * 2;

  // Default colors if not provided
  const defaultColors = [
    primaryColor,
    '#8884d8',
    '#82ca9d',
    '#ffc658',
    '#ff7300',
    '#00ff00',
    '#0088fe',
  ];

  const seriesColors =
    colors.length >= seriesCount
      ? colors
      : [...colors, ...defaultColors].slice(0, seriesCount);

  return (
    <View style={[{ width: '100%', height }, style]} onLayout={handleLayout}>
      <Svg width={chartWidth} height={height}>
        <Defs>
          {seriesColors.map((color, index) => (
            <LinearGradient
              key={`gradient-${index}`}
              id={`areaGradient-${index}`}
              x1='0%'
              y1='0%'
              x2='0%'
              y2='100%'
            >
              <Stop offset='0%' stopColor={color} stopOpacity='0.8' />
              <Stop offset='100%' stopColor={color} stopOpacity='0.3' />
            </LinearGradient>
          ))}
        </Defs>

        {/* Grid lines and Y-Axis Labels */}
        {showGrid && (
          <G>
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, index) => {
              const yPos = padding + ratio * chartHeight;
              // Calcul de la valeur proportionnelle (1 -> 0, 0 -> maxValue)
              const labelValue = maxValue > 0 ? (maxValue * (1 - ratio)) : 0;

              // Formatage: abrège les grands nombres (ex: 1500 -> 1.5k)
              const formatValue = (val: number) => {
                if (val === 0) return '0';
                if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
                if (val >= 1000) return (val / 1000).toFixed(1) + 'k';
                return Math.round(val).toString();
              };

              return (
                <G key={`grid-${index}`}>
                  <Line
                    x1={padding}
                    y1={yPos}
                    x2={chartWidth - padding}
                    y2={yPos}
                    stroke={mutedColor}
                    strokeWidth={0.5}
                    opacity={0.3}
                  />
                  {/* Valeurs sur l'axe des ordonnées (gauche) */}
                  <SvgText
                    x={padding - 5}
                    y={yPos + 4} // +4 pour centrer verticalement avec la ligne
                    fontSize={10}
                    fill={mutedColor}
                    textAnchor="end" // Aligne le texte à la droite (vers la ligne)
                  >
                    {formatValue(labelValue)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        )}

        {/* Stacked areas */}
        {Array.from({ length: seriesCount }, (_, seriesIndex) => (
          <AreaSeries
            key={`area-${seriesIndex}`}
            seriesIndex={seriesIndex}
            stackedData={stackedData}
            maxValue={maxValue}
            chartHeight={chartHeight}
            innerChartWidth={innerChartWidth}
            padding={padding}
            height={height}
            animationProgress={animationProgress}
            seriesColors={seriesColors}
          />
        ))}


        {/* Labels */}
        {showLabels && (
          <G>
            {data.map((point, index) => (
              <SvgText
                key={`label-${index}`}
                x={padding + (data.length > 1 ? (index / (data.length - 1)) * innerChartWidth : innerChartWidth / 2)}
                y={height - 5}
                textAnchor='middle'
                fontSize={12}
                fill={mutedColor}
              >
                {point.label || point.x.toString()}
              </SvgText>
            ))}
          </G>
        )}

        {/* Legend */}
        {categories.length > 0 && (
          <G>
            {categories.map((category, index) => (
              <G key={`legend-${index}`}>
                <Path
                  d={`M${padding + index * 80},${padding - 15} L${padding + index * 80 + 15
                    },${padding - 15}`}
                  stroke={seriesColors[index]}
                  strokeWidth={3}
                />
                <SvgText
                  x={padding + index * 80 + 20}
                  y={padding - 10}
                  fontSize={11}
                  fill={mutedColor}
                >
                  {category}
                </SvgText>
              </G>
            ))}
          </G>
        )}
      </Svg>
    </View>
  );
};
