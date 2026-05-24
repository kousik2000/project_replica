import { Component, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-generate-popup',
  imports: [CommonModule, FormsModule],
  templateUrl: './generate-popup.html',
  styleUrl: './generate-popup.scss',
})
export class GeneratePopup {
  noOfCarriers = signal<number>(10);
  generatedData = output<any>();

  // Layout constants
  private readonly BOX_HEIGHT = 80;
  private readonly CARRIER_HEIGHT = 20;
  private readonly CARRIER_MIN_WIDTH = 240;
  private readonly COUPLING_WIDTH = 40;
  private readonly CARRIER_PADDING = 40; // padding on each side of the carrier for boxes
  private readonly CARRIER_Y = 160;      // carrier top y
  private readonly BOX_Y = 80;           // box top y (above carrier)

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

  generateBoxData(carrierX: number) {
    const boxWidth = [120, 240];
    const randomInt = Math.floor(Math.random() * 2) + 1;
    const carrier_data = [];
    let boxOffset = 0; // cumulative offset of boxes within the carrier

    for (let j = 1; j <= randomInt; j++) {
      const randomWidth = boxWidth[Math.floor(Math.random() * boxWidth.length)];
      const randomColor = this.LIGHT_COLORS[Math.floor(Math.random() * this.LIGHT_COLORS.length)];

      const boxData = {
        box_id: j,
        color: randomColor,
        coords: {
          x: carrierX + boxOffset,
          y: this.BOX_Y,
          width: randomWidth,
          height: this.BOX_HEIGHT,
        },
      };
      carrier_data.push(boxData);
      boxOffset += randomWidth;
    }

    // Total box content width
    const totalBoxWidth = boxOffset;
    // Carrier width = padding + box content + padding, but minimum CARRIER_MIN_WIDTH
    const carrier_width = Math.max(totalBoxWidth, this.CARRIER_MIN_WIDTH);

    return { box_data: carrier_data, carrier_width: carrier_width };
  }

  getParsedJson() {
    const final_data = [];
    let prev_width = 0;

    for (let i = 1; i <= this.noOfCarriers(); i++) {
      const boxData = this.generateBoxData(prev_width);

      const carrierData = {
        carrier_id: i,
        coords: {
          x: prev_width,
          y: this.CARRIER_Y,
          width: boxData.carrier_width,
          height: this.CARRIER_HEIGHT,
        },
        boxes: boxData.box_data,
      };
      final_data.push(carrierData);

      // Move prev_width past this carrier + coupling gap
      prev_width += boxData.carrier_width + this.COUPLING_WIDTH;
    }

    return final_data;
  }

  onGenerate() {
    const parsedData = this.getParsedJson();
    this.generatedData.emit(parsedData);
  }
}
