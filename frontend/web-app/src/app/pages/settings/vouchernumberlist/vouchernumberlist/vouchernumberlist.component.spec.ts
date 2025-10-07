import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VouchernumberlistComponent } from './vouchernumberlist.component';

describe('VouchernumberlistComponent', () => {
  let component: VouchernumberlistComponent;
  let fixture: ComponentFixture<VouchernumberlistComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [VouchernumberlistComponent]
    });
    fixture = TestBed.createComponent(VouchernumberlistComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
