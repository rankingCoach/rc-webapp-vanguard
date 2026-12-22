// The interop wrapper: the Storybook test runner and the widget preview hand `react-apexcharts` over as a module object.
import ApexChart from 'react-apexcharts';
import type { ApexOptions } from 'apexcharts';
import React, { type ReactNode, useMemo, useState } from 'react';
import { ChartsPlaceholder } from '@vanguard/Charts/ChartsPlaceholder/ChartsPlaceholder';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import './CompetitionChart.scss';
import { generateGaussCurve } from '@helpers/charts/gauss-curve';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { getChartLineGradient, getVirtualAxis, updateAnnotationsPosition } from './competition-chart-geometry';
import { CompetitionChartAnnotationList } from './CompetitionChartAnnotationList/CompetitionChartAnnotationList';
import { CompetitionChartScale } from './CompetitionChartScale/CompetitionChartScale';

/**
 * Types
 * ---------------------------------------------------------------------------------------------------------------------
 */
export type CompetitionChartCompetitorType = {
  score: number;
  name: string;
  logo?: string;
  position?: number;
  reviewAmount: number;
};

export interface CompetitionChartBubbleContext {
  competitors: readonly CompetitionChartCompetitorType[];
  curvePeak: number;
  virtualize: (score: number) => number;
}

export interface CompetitionChartProps {
  competitors: readonly CompetitionChartCompetitorType[];
  renderBubbles?: (context: CompetitionChartBubbleContext) => ReactNode;
  bestInClassScore: number;
  industryStandardScore: number;
  businessScore: number;
  businessName: string;
  businessLogo: string;
}

/**
 * Component
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const CompetitionChart = (props: CompetitionChartProps) => {
  const { competitors, bestInClassScore, industryStandardScore, businessScore, renderBubbles } = props;
  // Design language (SWP-17 note 9): the area in the ground tint, the curve's middle stop the warning orange.
  const hasDesignLanguage = useHasDesignLanguageAttribute();
  const areaFill = hasDesignLanguage ? 'var(--fn-bg-var, var(--vgk-role-surface-variant))' : 'var(--n100, Canvas)';

  /**
   * Function | X Axis Virtualization
   */
  const ENLARGEMENT_COEFFICIENT = 2;
  const min = Math.floor(Math.min(industryStandardScore, bestInClassScore, businessScore));
  const max = Math.ceil(Math.max(industryStandardScore, bestInClassScore, businessScore));

  const getVirtualX = (x: number): number => getVirtualAxis(x, min, max, ENLARGEMENT_COEFFICIENT);

  /**
   * Declarations
   */
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [annotationsPosition, setAnnotationsPosition] = useState<number[]>([]);

  /**
   * Gauss Line Series
   */
  const getGaussSeries = (medianScore?: number): ApexAxisChartSeries => {
    let score = medianScore;
    if (!score) {
      score = 3.5;
    }
    if (score < 1) {
      score = 1;
    }
    if (score > 5) {
      score = 5;
    }

    const seriesTmp: ApexAxisChartSeries = [];
    seriesTmp.push({
      type: 'area',
      data: generateGaussCurve(score, getVirtualX),
    });
    return seriesTmp;
  };

  const series = getGaussSeries(industryStandardScore);

  /**
   * Options
   */
  const options: ApexOptions = useMemo(() => {
    return {
      chart: {
        events: {
          updated: (chartContext: { el?: Element }) => {
            updateAnnotationsPosition(setAnnotationsPosition, chartContext?.el);
          },
          mounted: (chartContext: { el?: Element }) => {
            setIsLoading(false);
            updateAnnotationsPosition(setAnnotationsPosition, chartContext?.el);
          },
        },
        toolbar: {
          show: false,
        },
        zoom: {
          enabled: false,
        },
        animations: {
          enabled: false,
        },
      },
      annotations: {
        position: 'front',
        xaxis: [
          {
            x: getVirtualX(industryStandardScore),
          },
          {
            x: getVirtualX(businessScore),
          },
          {
            x: getVirtualX(bestInClassScore),
          },
        ],
      },
      fill: {
        opacity: 1,
        colors: [areaFill],
        type: ['solid'],
      },
      markers: {
        shape: 'circle',
        colors: [areaFill],
        fillOpacity: 1,
        size: [0],
        strokeColors: ['none'],
      },
      tooltip: {
        enabled: false,
      },
      stroke: {
        curve: 'straight',
        lineCap: 'round',
        width: 6,
        fill: getChartLineGradient(
          getVirtualX(industryStandardScore) - 1,
          getVirtualX(bestInClassScore) - 1,
          getVirtualX(businessScore) - 1,
          100 / (getVirtualX(5) - 1),
          false,
          hasDesignLanguage ? 'var(--w500, var(--vgk-role-warn-fg))' : undefined,
        ),
      },
      grid: {
        show: false,
        borderColor: 'var(--n300, GrayText)',
        strokeDashArray: 6,
        position: 'front',
        xaxis: {
          lines: {
            show: false,
          },
        },
        yaxis: {
          lines: {
            show: false,
          },
        },
        padding: {
          left: 0,
          right: 0,
        },
      },
      xaxis: {
        type: 'numeric',
        tickAmount: getVirtualX(5) - 1,
        min: 1,
        max: getVirtualX(5),
        tickPlacement: 'on',
        crosshairs: {
          show: false,
        },
        labels: {
          show: false,
        },
        tooltip: {
          enabled: false,
        },
        axisTicks: {
          show: false,
        },
      },
      yaxis: {
        show: false,
        min: 0,
        max: 5,
      },
      legend: {
        show: false,
      },
      dataLabels: {
        enabled: false,
      },
    };
  }, [industryStandardScore, bestInClassScore, businessScore, competitors, hasDesignLanguage]);

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer className={'competition-chart-container'} testId={'CompetitionChart_Container'}>
      <Render if={isLoading}>
        <ChartsPlaceholder />
      </Render>

      <div className={'competition-chart-apexchart'}>
        <ApexChart type="area" options={options} series={series} width={'100%'} height={'340px'} />
      </div>

      <div
        style={{
          width: '100%',
          // maxWidth: "1000px",
          height: '0',
          position: 'relative',
        }}
      >
        <div
          style={{
            width: '100%',
            // maxWidth: "1000px",
            height: '300px',
            position: 'absolute',
            bottom: 28,
          }}
        >
          {renderBubbles?.({ competitors, curvePeak: industryStandardScore, virtualize: getVirtualX })}
        </div>
      </div>

      <CompetitionChartScale virtualizeFn={getVirtualX} />

      <CompetitionChartAnnotationList {...props} annotationsPosition={annotationsPosition} />
    </ComponentContainer>
  );
};
