import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GeneratePopup } from './generate-popup';

describe('GeneratePopup', () => {
  let component: GeneratePopup;
  let fixture: ComponentFixture<GeneratePopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GeneratePopup]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GeneratePopup);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
