import { Column, Entity, OneToMany, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { Showing } from '../../showings/entities/showing.entity';

@Entity('halls')
@Unique('uq_halls_name', ['name'])
export class Hall {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'integer' })
  rows: number;

  @Column({ name: 'seats_per_row', type: 'integer' })
  seatsPerRow: number;

  @OneToMany(() => Showing, (showing) => showing.hall)
  showings: Showing[];
}

export interface HallSeat {
  row: number;
  seat: number;
}
