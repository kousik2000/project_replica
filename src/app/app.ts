import {
  Component,
  signal,
  ViewChild,
  ElementRef,
  AfterViewInit,
  ChangeDetectionStrategy,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { select, zoom } from 'd3';
import { GeneratePopup } from './components/generate-popup/generate-popup';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, GeneratePopup],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements AfterViewInit {

  protected readonly title = signal('project-replica');
  showPopup = signal<boolean>(true);
  carriersData = signal<any[]>([]);

  @ViewChild('containerRef')
  containerRef!: ElementRef<HTMLDivElement>;

  @ViewChild('svgContainer')
  svgContainer!: ElementRef<HTMLDivElement>;

  viewDimConfig!: any;
  zoom!: any;
  svgElement: any;
  groupElement: any;
  isDragging = false;
  startX = 0;
  // viewBox panning state
  viewBoxX = 0;
  totalContentWidth = 0;

  // Layout constants (must match generate-popup)
  private readonly BOX_HEIGHT = 80;
  private readonly CARRIER_HEIGHT = 20;
  private readonly CARRIER_MIN_WIDTH = 240;
  private readonly COUPLING_WIDTH = 40;
  private readonly CARRIER_PADDING = 40;
  private readonly CARRIER_Y = 160;
  private readonly BOX_Y = 80;
  private readonly LIGHT_COLORS = [
    '#FFE0B2', // light orange
    '#FFF9C4', // light yellow
    '#C8E6C9', // light green
    '#B3E5FC', // light blue
    '#D1C4E9', // light purple
    '#F8BBD0', // light pink
    '#E0F2F1', // light teal
    '#FFECB3', // light amber
    '#DCEDC8', // light lime green
    '#F5F5F5', // light grey
  ];

  ngAfterViewInit(): void {
    if (this.carriersData().length === 0) {
      return;
    }
    this.viewDimConfig = this.onConstructViewDimConfig(
      this.containerRef
    );
    this.registerZoomPanHander();
    this.createSvg();
    this.setupDragAndScroll();
  }

  onConstructViewDimConfig(elementContainer: ElementRef<HTMLElement>) {
    let rendererHeight = elementContainer.nativeElement.offsetHeight;
    const rendererWidth = elementContainer.nativeElement.offsetWidth;
    const margin = {
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    };

    return {
      rendererHeight,
      rendererWidth,
      margin,
      viewHeight: rendererHeight,
      viewWidth: rendererWidth,
      rendererInstance: elementContainer,
    };
  }

  createSvg(): void {
    const svgHeight = this.viewDimConfig.viewHeight;
    const viewWidth = this.viewDimConfig.viewWidth;

    // Clear existing SVG if any
    select(this.viewDimConfig.rendererInstance.nativeElement).selectAll('svg').remove();

    // compute total content width from carriers
    const totalWidth = this.calculateTotalWidth();
    this.totalContentWidth = totalWidth;

    // Ensure viewBoxX is within bounds
    this.viewBoxX = Math.max(0, Math.min(this.viewBoxX, Math.max(0, totalWidth - viewWidth)));

    // Create svg with fixed viewport width and viewBox for panning
    this.svgElement = select(this.viewDimConfig.rendererInstance.nativeElement)
      .append('svg')
      .attr('width', viewWidth)
      .attr('height', svgHeight)
      .attr('viewBox', `${this.viewBoxX} 0 ${viewWidth} ${svgHeight}`)
      .attr('preserveAspectRatio', 'xMinYMid meet')
      .style('display', 'block')
      .style('overflow', 'hidden');

    this.groupElement = this.svgElement.append('g');

    // Render carriers, boxes, and couplings
    const carriers = this.carriersData();
    carriers.forEach((carrier, index) => {
      this.renderCarrier(carrier);

      // Render coupling between carriers (grey rectangle)
      if (index < carriers.length - 1) {
        this.renderCoupling(carrier);
      }
    });
  }

  renderCoupling(carrier: any): void {
    const couplingX = carrier.coords.x + carrier.coords.width;
    const couplingY = carrier.coords.y;
    const couplingHeight = carrier.coords.height;

    this.groupElement.append('rect')
      .attr('x', couplingX)
      .attr('y', couplingY)
      .attr('width', this.COUPLING_WIDTH)
      .attr('height', couplingHeight)
      .attr('fill', '#BDC3C7') // cement silver
      .attr('stroke', '#95A5A6')
      .attr('stroke-width', 1)
      .attr('class', 'coupling');
  }

  renderCarrier(carrier: any): void {
    const carrierGroup = this.groupElement.append('g')
      .attr('class', 'carrier-group')
      .attr('id', `carrier-${carrier.carrier_id}`);

    // Render boxes (containers) FIRST so they appear in the SVG
    // (but visually they are above the carrier due to y coordinates)
    carrier.boxes.forEach((box: any) => {
      carrierGroup.append('rect')
        .attr('x', box.coords.x)
        .attr('y', box.coords.y)
        .attr('width', box.coords.width)
        .attr('height', box.coords.height)
        .attr('fill', box.color || '#FFE0B2')
        .attr('stroke', '#333')
        .attr('stroke-width', 1)
        .attr('class', 'box');

      // Add box label (Box 1, Box 2, etc.)
      carrierGroup.append('text')
        .attr('x', box.coords.x + box.coords.width / 2)
        .attr('y', box.coords.y + box.coords.height / 2)
        .attr('text-anchor', 'middle')
        .attr('dy', '0.3em')
        .attr('font-size', '12px')
        .attr('fill', '#333')
        .text(`Box ${box.box_id}`);
    });

    // Render carrier (wagon) below the boxes
    carrierGroup.append('rect')
      .attr('x', carrier.coords.x)
      .attr('y', carrier.coords.y)
      .attr('width', carrier.coords.width)
      .attr('height', carrier.coords.height)
      .attr('fill', '#795548') // brown wagon
      .attr('stroke', '#333')
      .attr('stroke-width', 2);

    // Add carrier ID text below the carrier
    carrierGroup.append('text')
      .attr('x', carrier.coords.x + carrier.coords.width / 2)
      .attr('y', carrier.coords.y + carrier.coords.height + 18)
      .attr('text-anchor', 'middle')
      .attr('font-size', '12px')
      .attr('fill', '#333')
      .text(`Carrier ${carrier.carrier_id}`);
  }

  calculateTotalWidth(): number {
    let totalWidth = 0;
    const carriers = this.carriersData();
    carriers.forEach((carrier, index) => {
      totalWidth += carrier.coords.width;
      if (index < carriers.length - 1) {
        totalWidth += this.COUPLING_WIDTH;
      }
    });
    return totalWidth;
  }

  onGeneratedData(data: any[]): void {
    this.carriersData.set(data);
    this.showPopup.set(false);

    // Delay rendering until DOM is updated
    setTimeout(() => {
      this.viewDimConfig = this.onConstructViewDimConfig(this.containerRef);
      this.createSvg();
      this.setupDragAndScroll();
    }, 100);
  }

  addNewCarrier(): void {
    const currentData = this.carriersData();

    // Calculate the x position for the new carrier
    // It goes after the last carrier + its coupling gap
    let newCarrierX = 0;
    currentData.forEach((carrier, index) => {
      newCarrierX += carrier.coords.width + this.COUPLING_WIDTH;
    });

    // Generate random boxes
    const boxWidth = [120, 240];
    const randomInt = Math.floor(Math.random() * 2) + 1;
    const carrier_data = [];
    let boxOffset = 0;

    for (let j = 1; j <= randomInt; j++) {
      const randomWidth = boxWidth[Math.floor(Math.random() * boxWidth.length)];
      const randomColor = this.LIGHT_COLORS[Math.floor(Math.random() * this.LIGHT_COLORS.length)];

      const boxData = {
        box_id: j,
        color: randomColor,
        coords: {
          x: newCarrierX + boxOffset,
          y: this.BOX_Y,
          width: randomWidth,
          height: this.BOX_HEIGHT,
        },
      };
      carrier_data.push(boxData);
      boxOffset += randomWidth;
    }

    const totalBoxWidth = boxOffset;
    const carrierWidth = Math.max(totalBoxWidth, this.CARRIER_MIN_WIDTH);

    const newCarrier = {
      carrier_id: currentData.length + 1,
      coords: {
        x: newCarrierX,
        y: this.CARRIER_Y,
        width: carrierWidth,
        height: this.CARRIER_HEIGHT,
      },
      boxes: carrier_data,
    };

    const updatedData = [...currentData, newCarrier];
    this.carriersData.set(updatedData);

    // Re-render entire SVG to include coupling and proper layout
    setTimeout(() => {
      this.viewDimConfig = this.onConstructViewDimConfig(this.containerRef);
      this.createSvg();
      this.setupDragAndScroll();
    }, 50);
  }

  setupDragAndScroll(): void {
    const container = this.svgContainer?.nativeElement;
    if (!container) return;

    const viewWidth = this.viewDimConfig.viewWidth;
    const totalWidth = this.totalContentWidth || this.calculateTotalWidth();
    const maxViewBoxX = Math.max(0, totalWidth - viewWidth);

    let startViewBoxX = 0;

    container.addEventListener('mousedown', (e: MouseEvent) => {
      this.isDragging = true;
      this.startX = e.pageX;
      startViewBoxX = this.viewBoxX;
    });

    container.addEventListener('mouseleave', () => {
      this.isDragging = false;
    });

    container.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    container.addEventListener('mousemove', (e: MouseEvent) => {
      if (!this.isDragging) return;

      const delta = this.startX - e.pageX; // positive when dragging left
      const desired = startViewBoxX + delta * 1.5; // sensitivity

      // Clamp
      this.viewBoxX = Math.max(0, Math.min(maxViewBoxX, desired));

      // Apply viewBox pan
      if (this.svgElement) {
        const svgHeight = this.viewDimConfig.viewHeight;
        this.svgElement.attr('viewBox', `${this.viewBoxX} 0 ${viewWidth} ${svgHeight}`);
      }
    });
  }

  registerZoomPanHander(): void {
    this.zoom = zoom()
      .scaleExtent([1, 1])
      .on('zoom', (event: any) => {
        select('svg g')
          .attr('transform', event.transform);
      });
  }
}