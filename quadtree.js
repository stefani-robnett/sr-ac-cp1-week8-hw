class Point {
  constructor (x, y, userData) {
    this.x = x;
    this.y = y;
    this.userData = userData;
  }
}

// Add 
class Circle {
    constructor( x, y, r){
        this.x = x; 
        this.y = y;
        this.r = r;

    }
    contains(point) {
        let distX = Math.abs(this.x - point.x);
        let distY = Math.abs(this.y - point.y);
        let distance = Math.sqrt(Math.pow(distX, 2) + Math.pow(distY, 2));

        if (distance <= this.r) {
            return true;
        }   else {
            return false;
        }
    } 
    intersects(boundary) {
        let closeX = this.x;
        let closeY = this.y;
        if (this.x < boundary.x - boundary.w) {
            closeX = boundary.x - boundary.w;
        } else if (this.x > boundary.x + boundary.w){
            closeX = boundary.x + boundary.w;
        }
         

        if (this.y > boundary.y + boundary.h) {
            closeY = boundary.y + boundary.h;
        } else if (this.y < boundary.y - boundary.h){
            closeY = boundary.y - boundary.h;
        }

        let distX = Math.abs(this.x - closeX);
        let distY = Math.abs(this.y - closeY);
        let distance = Math.sqrt(Math.pow(distX, 2) + Math.pow(distY, 2));

        if (distance <= this.r) {
            return true;
        } else {
            return false;
        }
    }
}



// Rect is ths shape that we build our quadtree boundaries, capacity and points within
class Rect {
  constructor(x, y, w, h){
    this.x = x; 
    this.y = y;
    this.w = w;
    this.h = h;
  }

  contains(point){
    if (point.x >= this.x - this.w && 
        point.x < this.x + this.w &&
        point.y >= this.y - this.h &&
        point.y < this.y + this.h) {
      return true;
    }
    else {
      return false;
    }
  }
    // setting up for collision detection
    intersects(boundary) {
        let boundaryR = boundary.x + boundary.w; 
        let boundaryL = boundary.x - boundary.w;
        let boundaryT = boundary.y - boundary.h;
        let boundaryB = boundary.y + boundary.h;

        let rangeR = this.x + this.w;
        let rangeL = this.x - this.w;
        let rangeT = this.y - this.h;
        let rangeB = this.y + this.h;

        if (boundaryR >= rangeL &&
            boundaryL <= rangeR &&
            boundaryT <= rangeB &&
            boundaryB >= rangeT) {
            return true; 
        }
        else {
            return false;
        }
        
    }
}

class QuadTree {
  constructor(boundary, capacity){
    this.boundary = boundary;
    this.capacity = capacity;
    this.points = [];
    this.divided = false;
  }

    clearQuadtree(){
        this.points = [];
        this.divided = false;
    }
  // allows us to insert points
  insert(point){
    // if the boundary does not contain a point, return false
    if(!this.boundary.contains(point)){ 
      return false;
    }
    if (this.points.length < this.capacity){
        this.points.push(point);
        return true;
    } else{ 
        if(!this.divided) {
            this.subdivide();
        }

        if (this.northeast.insert(point)) {
            return true;
        } else if (this.northwest.insert(point)){
            return true;
        } else if (this.southeast.insert(point)){
            return true; 
        } else if (this.southwest.insert(point)) {
            return true;
        }

    }
    return false;
  }

  // subdivide the squares into smaller squares
  subdivide() {
    let x = this.boundary.x;
    let y = this.boundary.y; 
    let w = this.boundary.w; 
    let h = this.boundary.h;

    let northeastBoundary = new Rect(x +w/2, y -h/2, w/2, h/2)
    this.northeast = new QuadTree(northeastBoundary, this.capacity);
    let northwestBoundary = new Rect(x - w/2, y -h/2, w/2, h/2)
    this.northwest = new QuadTree(northwestBoundary, this.capacity);
    let southeastBoundary = new Rect(x +w/2, y +h/2, w/2, h/2)
    this.southeast = new QuadTree(southeastBoundary, this.capacity);
    let southwestBoundary = new Rect(x -w/2, y +h/2, w/2, h/2)
    this.southwest = new QuadTree(southwestBoundary, this.capacity);

    this.divided = true;
  }

  // allows us to query what's in the squares
  query(range, found){
    if (!range.intersects(this.boundary)) {
        
        return false; 
        // this looks to see if the points are in the boundary
    } else {
        for (let i=0; i<this.points.length; i++){
            // this looks to see if the points are in the range
            if (range.contains(this.points[i])) {
                found.push(this.points[i]);
            }
        }

        // check the smaller squares once, after this square's own points
        if (this.divided) {
            this.northeast.query(range, found);
            this.northwest.query(range, found);
            this.southeast.query(range, found);
            this.southwest.query(range, found);
        }
    }
    return found;

  }
  // draws the quadtree as thin 1px lines.
  // each divided quadrant only draws the + that splits it into four, so every
  // line is drawn exactly once (drawing each quadrant's whole rectangle would
  // draw shared edges two or three times on top of each other, which makes them
  // look thicker). The outer edge is covered by the tank wall, so it's skipped.
  display() {
    if (!this.divided) return;

    stroke("#000057");
    strokeWeight(1);

    // a 1px line on a whole-number coordinate is smeared across two pixels,
    // so put it in the middle of a pixel (x.5) to keep it a crisp single pixel
    let x = floor(this.boundary.x) + 0.5;
    let y = floor(this.boundary.y) + 0.5;
    let left = this.boundary.x - this.boundary.w;
    let right = this.boundary.x + this.boundary.w;
    let top = this.boundary.y - this.boundary.h;
    let bottom = this.boundary.y + this.boundary.h;

    line(x, top, x, bottom);   // vertical split
    line(left, y, right, y);   // horizontal split

    // for (let i=0; i<this.points.length; i++){
    //     noStroke();
    //     fill(255, 0, 0);
    //     ellipse(this.points[i].x, this.points[i].y, 10, 10);
    // }

    this.northeast.display();
    this.northwest.display();
    this.southeast.display();
    this.southwest.display();
  }


}